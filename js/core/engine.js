/* =============================================================
   PIXEL VAULT ARCADE — shared game engine
   Plain classic script (no modules, no build step) so every page
   also works when opened directly from the file system.
   Exposes a single global: window.Arcade
   ============================================================= */

(function (global) {
	"use strict"

	var Arcade = {}

	/* ---------------------------------------------------------- math */
	Arcade.clamp = function (v, lo, hi) {
		return v < lo ? lo : v > hi ? hi : v
	}
	Arcade.rand = function (lo, hi) {
		return lo + Math.random() * (hi - lo)
	}
	Arcade.randInt = function (lo, hi) {
		return Math.floor(lo + Math.random() * (hi - lo + 1))
	}
	Arcade.pick = function (arr) {
		return arr[Math.floor(Math.random() * arr.length)]
	}
	Arcade.lerp = function (a, b, t) {
		return a + (b - a) * t
	}
	/* axis-aligned box overlap: {x,y,w,h} */
	Arcade.hit = function (a, b) {
		return (
			a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
		)
	}

	/* ------------------------------------------------------- storage */
	var NS = "pixelvault:"
	var store = {
		get: function (key, fallback) {
			try {
				var raw = global.localStorage.getItem(NS + key)
				return raw === null ? fallback : JSON.parse(raw)
			} catch (e) {
				return fallback
			}
		},
		set: function (key, value) {
			try {
				global.localStorage.setItem(NS + key, JSON.stringify(value))
			} catch (e) {
				/* private mode / quota — scores just won't persist */
			}
		}
	}
	Arcade.store = store

	Arcade.best = function (id) {
		var v = store.get("best:" + id, 0)
		return typeof v === "number" ? v : 0
	}
	Arcade.saveBest = function (id, score) {
		if (score > Arcade.best(id)) {
			store.set("best:" + id, score)
			return true
		}
		return false
	}

	/* --------------------------------------------- canvas stage (DPR) */
	Arcade.stage = function (canvas, W, H) {
		var ctx = canvas.getContext("2d")
		canvas.style.aspectRatio = W + " / " + H

		function resize() {
			var dpr = Math.min(global.devicePixelRatio || 1, 2)
			var rect = canvas.getBoundingClientRect()
			var cssW = rect.width || W
			var w = Math.max(1, Math.round(cssW * dpr))
			var h = Math.max(1, Math.round(((cssW * H) / W) * dpr))
			if (canvas.width !== w || canvas.height !== h) {
				canvas.width = w
				canvas.height = h
			}
			/* logical coordinates -> device pixels */
			ctx.setTransform(w / W, 0, 0, h / H, 0, 0)
		}

		resize()
		global.addEventListener("resize", resize)
		return { canvas: canvas, ctx: ctx, W: W, H: H, resize: resize }
	}

	Arcade.roundRect = function (ctx, x, y, w, h, r) {
		r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)
		ctx.beginPath()
		ctx.moveTo(x + r, y)
		ctx.arcTo(x + w, y, x + w, y + h, r)
		ctx.arcTo(x + w, y + h, x, y + h, r)
		ctx.arcTo(x, y + h, x, y, r)
		ctx.arcTo(x, y, x + w, y, r)
		ctx.closePath()
	}

	/* Reads the page accent colour set per game in the HTML. */
	Arcade.accent = function (fallback) {
		try {
			var v = getComputedStyle(document.body)
				.getPropertyValue("--accent")
				.trim()
			return v || fallback || "#34e5a0"
		} catch (e) {
			return fallback || "#34e5a0"
		}
	}

	/* ---------------------------------------------------------- loop */
	Arcade.loop = function (step) {
		var raf = 0
		var last = 0
		var stopped = false
		var paused = false

		function frame(t) {
			if (stopped) return
			if (!last) last = t
			var dt = (t - last) / 1000
			last = t
			if (dt > 0.05) dt = 0.05 /* clamp tab-switch gaps */
			if (!paused) step(dt)
			Arcade.input.endFrame()
			raf = global.requestAnimationFrame(frame)
		}
		raf = global.requestAnimationFrame(frame)

		var handle = {
			stop: function () {
				stopped = true
				global.cancelAnimationFrame(raf)
			},
			setPaused: function (v) {
				paused = !!v
				last = 0
			},
			isPaused: function () {
				return paused
			}
		}

		document.addEventListener("visibilitychange", function () {
			if (document.hidden) handle.setPaused(true)
		})
		return handle
	}

	/* --------------------------------------------------------- input */
	var down = {}
	var tapped = {}
	var keyListeners = []
	var BLOCKED = {
		ArrowUp: 1,
		ArrowDown: 1,
		ArrowLeft: 1,
		ArrowRight: 1,
		Space: 1
	}

	global.addEventListener("keydown", function (e) {
		if (BLOCKED[e.code]) e.preventDefault()
		if (!down[e.code]) tapped[e.code] = true
		down[e.code] = true
		for (var i = 0; i < keyListeners.length; i++) keyListeners[i](e.code, e)
	})
	global.addEventListener("keyup", function (e) {
		down[e.code] = false
	})
	global.addEventListener("blur", function () {
		down = {}
	})

	Arcade.input = {
		isDown: function () {
			for (var i = 0; i < arguments.length; i++) {
				if (down[arguments[i]]) return true
			}
			return false
		},
		wasTapped: function () {
			for (var i = 0; i < arguments.length; i++) {
				if (tapped[arguments[i]]) return true
			}
			return false
		},
		endFrame: function () {
			tapped = {}
		},
		onKey: function (cb) {
			keyListeners.push(cb)
		},
		dir: function () {
			var x = 0
			var y = 0
			if (this.isDown("ArrowLeft", "KeyA")) x -= 1
			if (this.isDown("ArrowRight", "KeyD")) x += 1
			if (this.isDown("ArrowUp", "KeyW")) y -= 1
			if (this.isDown("ArrowDown", "KeyS")) y += 1
			return { x: x, y: y }
		}
	}

	/* Swipe + tap on the stage, for phones. */
	Arcade.onSwipe = function (el, onDir, onTap) {
		if (!el) return
		var sx = 0
		var sy = 0
		var live = false
		el.addEventListener(
			"touchstart",
			function (e) {
				var t = e.changedTouches[0]
				sx = t.clientX
				sy = t.clientY
				live = true
			},
			{ passive: true }
		)
		el.addEventListener(
			"touchend",
			function (e) {
				if (!live) return
				live = false
				var t = e.changedTouches[0]
				var dx = t.clientX - sx
				var dy = t.clientY - sy
				if (Math.abs(dx) < 24 && Math.abs(dy) < 24) {
					if (onTap) onTap()
					return
				}
				if (!onDir) return
				if (Math.abs(dx) > Math.abs(dy)) onDir(dx > 0 ? "right" : "left")
				else onDir(dy > 0 ? "down" : "up")
			},
			{ passive: true }
		)
	}

	/* On-screen D-pad buttons rendered on every game page. */
	Arcade.onDpad = function (cb) {
		var els = document.querySelectorAll("[data-dir]")
		for (var i = 0; i < els.length; i++) {
			;(function (el) {
				var dir = el.getAttribute("data-dir")
				el.addEventListener("click", function (e) {
					e.preventDefault()
					cb(dir)
				})
				el.addEventListener(
					"touchstart",
					function (e) {
						e.preventDefault()
						cb(dir)
					},
					{ passive: false }
				)
			})(els[i])
		}
	}

	Arcade.bind = function (action, fn) {
		var els = document.querySelectorAll('[data-action="' + action + '"]')
		for (var i = 0; i < els.length; i++) {
			els[i].addEventListener("click", fn)
		}
	}

	/* ---------------------------------------------------------- audio */
	var AC = global.AudioContext || global.webkitAudioContext
	var actx = null
	var muted = store.get("muted", false) === true

	function audio() {
		if (!AC) return null
		if (!actx) {
			try {
				actx = new AC()
			} catch (e) {
				return null
			}
		}
		if (actx.state === "suspended" && actx.resume) actx.resume()
		return actx
	}

	function tone(freq, dur, type, vol) {
		if (muted) return
		var a = audio()
		if (!a) return
		var osc = a.createOscillator()
		var gain = a.createGain()
		osc.type = type || "square"
		osc.frequency.value = freq
		osc.connect(gain)
		gain.connect(a.destination)
		var t = a.currentTime
		var v = vol == null ? 0.05 : vol
		gain.gain.setValueAtTime(0.0001, t)
		gain.gain.linearRampToValueAtTime(v, t + 0.012)
		gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
		osc.start(t)
		osc.stop(t + dur + 0.03)
	}

	Arcade.sfx = {
		tone: tone,
		blip: function () {
			tone(680, 0.06, "square", 0.04)
		},
		eat: function () {
			tone(880, 0.07, "triangle", 0.05)
			tone(1320, 0.05, "triangle", 0.025)
		},
		jump: function () {
			tone(520, 0.11, "sine", 0.06)
		},
		hit: function () {
			tone(160, 0.2, "sawtooth", 0.06)
		},
		power: function () {
			tone(440, 0.09, "square", 0.045)
			global.setTimeout(function () {
				tone(660, 0.09, "square", 0.045)
			}, 90)
			global.setTimeout(function () {
				tone(880, 0.13, "square", 0.045)
			}, 180)
		},
		over: function () {
			tone(300, 0.18, "sawtooth", 0.06)
			global.setTimeout(function () {
				tone(200, 0.26, "sawtooth", 0.06)
			}, 170)
		},
		isMuted: function () {
			return muted
		},
		setMuted: function (v) {
			muted = !!v
			store.set("muted", muted)
		}
	}

	/* ------------------------------------------------------------- UI */
	Arcade.hud = function (name, value) {
		var el = document.querySelector('[data-hud="' + name + '"]')
		if (el) el.textContent = String(value)
	}

	var overlayEl = null
	function overlayNode() {
		if (!overlayEl) overlayEl = document.querySelector("[data-overlay]")
		return overlayEl
	}

	Arcade.overlay = {
		show: function (opts) {
			var el = overlayNode()
			if (!el) return
			opts = opts || {}
			el.innerHTML =
				'<div class="overlay__card">' +
				(opts.kicker
					? '<p class="overlay__kicker">' + opts.kicker + "</p>"
					: "") +
				'<h2 class="overlay__title">' +
				(opts.title || "") +
				"</h2>" +
				(opts.text ? '<p class="overlay__text">' + opts.text + "</p>" : "") +
				'<button type="button" class="btn btn--accent" data-overlay-btn>' +
				(opts.button || "Play") +
				"</button>" +
				'<p class="overlay__hint">' +
				(opts.hint || "") +
				"</p>" +
				"</div>"
			el.hidden = false
			var btn = el.querySelector("[data-overlay-btn]")
			if (btn && opts.onAction) {
				btn.addEventListener("click", function () {
					opts.onAction()
				})
			}
			if (btn) {
				global.setTimeout(function () {
					try {
						btn.focus({ preventScroll: true })
					} catch (e) {
						/* ignore */
					}
				}, 40)
			}
		},
		hide: function () {
			var el = overlayNode()
			if (el) el.hidden = true
		},
		isOpen: function () {
			var el = overlayNode()
			return !!el && !el.hidden
		}
	}

	global.Arcade = Arcade
})(window)
