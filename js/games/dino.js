/* Desert Dash — endless side-scrolling runner (Chrome-dino style). */
(function () {
	"use strict"

	var A = window.Arcade
	var ID = "dino"
	var W = 960
	var H = 330
	var GROUND = 268
	var GRAV = 2600
	var JUMP = -830

	var canvas = document.querySelector("[data-canvas]")
	var stage = A.stage(canvas, W, H)
	var ctx = stage.ctx
	var accent = A.accent("#f5b544")

	var mode, speed, dist, score, spawn, obstacles, clouds, dunes, hero, legT

	function reset() {
		speed = 340
		dist = 0
		score = 0
		spawn = 0.9
		legT = 0
		obstacles = []
		clouds = []
		dunes = []
		for (var i = 0; i < 5; i++) {
			clouds.push({ x: A.rand(0, W), y: A.rand(40, 130), s: A.rand(0.5, 1) })
		}
		for (var j = 0; j < 7; j++) {
			dunes.push({ x: A.rand(0, W), w: A.rand(120, 260), h: A.rand(18, 46) })
		}
		hero = { x: 96, y: GROUND, vy: 0, h: 46, w: 34, duck: false, ground: true }
		A.hud("score", 0)
		A.hud("best", A.best(ID))
		A.hud("speed", "1.0x")
	}

	function spawnObstacle() {
		var roll = Math.random()
		if (roll < 0.62) {
			var count = A.randInt(1, 3)
			var hgt = A.randInt(38, 62)
			obstacles.push({
				type: "cactus",
				x: W + 40,
				y: GROUND - hgt,
				w: 16 * count + 6 * (count - 1),
				h: hgt,
				n: count
			})
		} else if (roll < 0.86) {
			obstacles.push({
				type: "rock",
				x: W + 40,
				y: GROUND - 26,
				w: 46,
				h: 26
			})
		} else {
			var high = Math.random() < 0.5
			obstacles.push({
				type: "bird",
				x: W + 40,
				y: high ? GROUND - 116 : GROUND - 64,
				w: 42,
				h: 26,
				flap: 0
			})
		}
	}

	function heroBox() {
		var h = hero.duck && hero.ground ? 26 : hero.h
		return { x: hero.x + 4, y: hero.y - h + 2, w: hero.w - 8, h: h - 4 }
	}

	function start() {
		reset()
		mode = "play"
		A.overlay.hide()
	}

	function gameOver() {
		mode = "over"
		var record = A.saveBest(ID, score)
		A.hud("best", A.best(ID))
		A.sfx.over()
		A.overlay.show({
			kicker: record ? "New personal best" : "Wiped out",
			title: score + " m",
			text: "Top speed " + (speed / 340).toFixed(1) + "x. Try ducking under the high birds.",
			button: "Run again",
			hint: "Space to run",
			onAction: start
		})
	}

	function togglePause() {
		if (mode === "play") {
			mode = "pause"
			A.overlay.show({
				kicker: "Paused",
				title: score + " m so far",
				button: "Resume",
				hint: "Press P to resume",
				onAction: togglePause
			})
		} else if (mode === "pause") {
			mode = "play"
			A.overlay.hide()
		}
	}

	function jump() {
		if (mode !== "play") {
			start()
			return
		}
		if (hero.ground) {
			hero.vy = JUMP
			hero.ground = false
			A.sfx.jump()
		}
	}

	function update(dt) {
		if (mode !== "play") return

		speed = Math.min(880, speed + dt * 15)
		dist += speed * dt
		var next = Math.floor(dist / 12)
		if (next !== score) {
			if (next % 100 === 0 && next > 0) A.sfx.power()
			score = next
			A.hud("score", score)
			A.hud("speed", (speed / 340).toFixed(1) + "x")
		}

		hero.duck = A.input.isDown("ArrowDown", "KeyS")
		if (hero.duck && !hero.ground) hero.vy += GRAV * 0.6 * dt /* fast fall */

		hero.vy += GRAV * dt
		hero.y += hero.vy * dt
		if (hero.y >= GROUND) {
			hero.y = GROUND
			hero.vy = 0
			hero.ground = true
		}
		legT += dt * (speed / 60)

		spawn -= dt
		if (spawn <= 0) {
			spawnObstacle()
			spawn = A.rand(0.62, 1.25) * (340 / speed) + 0.28
		}

		var box = heroBox()
		for (var i = obstacles.length - 1; i >= 0; i--) {
			var o = obstacles[i]
			o.x -= speed * dt
			if (o.type === "bird") o.flap += dt * 10
			if (o.x + o.w < -60) {
				obstacles.splice(i, 1)
				continue
			}
			if (A.hit(box, { x: o.x + 3, y: o.y + 3, w: o.w - 6, h: o.h - 6 })) {
				A.sfx.hit()
				gameOver()
				return
			}
		}

		for (var c = 0; c < clouds.length; c++) {
			clouds[c].x -= speed * 0.16 * clouds[c].s * dt
			if (clouds[c].x < -120) {
				clouds[c].x = W + A.rand(20, 160)
				clouds[c].y = A.rand(40, 130)
			}
		}
		for (var d = 0; d < dunes.length; d++) {
			dunes[d].x -= speed * 0.34 * dt
			if (dunes[d].x + dunes[d].w < -40) {
				dunes[d].x = W + A.rand(0, 180)
				dunes[d].w = A.rand(120, 260)
				dunes[d].h = A.rand(18, 46)
			}
		}
	}

	/* ------------------------------------------------------- drawing */
	function render() {
		var g = ctx.createLinearGradient(0, 0, 0, H)
		g.addColorStop(0, "#0a1220")
		g.addColorStop(1, "#141c2c")
		ctx.fillStyle = g
		ctx.fillRect(0, 0, W, H)

		/* sun */
		ctx.fillStyle = "rgba(245,181,68,0.14)"
		ctx.beginPath()
		ctx.arc(792, 92, 54, 0, 6.3)
		ctx.fill()

		ctx.fillStyle = "rgba(255,255,255,0.09)"
		for (var c = 0; c < clouds.length; c++) {
			var cl = clouds[c]
			ctx.beginPath()
			ctx.ellipse(cl.x, cl.y, 42 * cl.s, 12 * cl.s, 0, 0, 6.3)
			ctx.ellipse(cl.x + 26 * cl.s, cl.y - 6 * cl.s, 26 * cl.s, 10 * cl.s, 0, 0, 6.3)
			ctx.fill()
		}

		ctx.fillStyle = "rgba(255,255,255,0.045)"
		for (var d = 0; d < dunes.length; d++) {
			var du = dunes[d]
			ctx.beginPath()
			ctx.moveTo(du.x, GROUND)
			ctx.quadraticCurveTo(du.x + du.w / 2, GROUND - du.h, du.x + du.w, GROUND)
			ctx.fill()
		}

		/* ground */
		ctx.strokeStyle = "#31405f"
		ctx.lineWidth = 2
		ctx.beginPath()
		ctx.moveTo(0, GROUND + 1)
		ctx.lineTo(W, GROUND + 1)
		ctx.stroke()
		ctx.fillStyle = "#0c1322"
		ctx.fillRect(0, GROUND + 2, W, H - GROUND)
		ctx.fillStyle = "rgba(255,255,255,0.1)"
		var off = dist % 60
		for (var s = -1; s < W / 60 + 1; s++) {
			ctx.fillRect(s * 60 - off + 10, GROUND + 14, 22, 2)
			ctx.fillRect(s * 60 - off + 40, GROUND + 30, 12, 2)
		}

		/* obstacles */
		for (var i = 0; i < obstacles.length; i++) {
			var o = obstacles[i]
			if (o.type === "cactus") {
				ctx.fillStyle = "#3f9a6c"
				for (var n = 0; n < o.n; n++) {
					var bx = o.x + n * 22
					A.roundRect(ctx, bx, o.y, 16, o.h, 7)
					ctx.fill()
					ctx.fillRect(bx + 2, o.y + o.h * 0.34, 12, 3)
				}
			} else if (o.type === "rock") {
				ctx.fillStyle = "#59667f"
				ctx.beginPath()
				ctx.moveTo(o.x, o.y + o.h)
				ctx.lineTo(o.x + 12, o.y)
				ctx.lineTo(o.x + 32, o.y + 4)
				ctx.lineTo(o.x + o.w, o.y + o.h)
				ctx.closePath()
				ctx.fill()
			} else {
				var up = Math.sin(o.flap) > 0
				ctx.fillStyle = "#c9d4ee"
				ctx.beginPath()
				ctx.ellipse(o.x + 20, o.y + 14, 16, 8, 0, 0, 6.3)
				ctx.fill()
				ctx.beginPath()
				ctx.moveTo(o.x + 16, o.y + 12)
				ctx.lineTo(o.x + 2, o.y + (up ? -2 : 26))
				ctx.lineTo(o.x + 26, o.y + 14)
				ctx.closePath()
				ctx.fill()
			}
		}

		/* runner */
		var hh = hero.duck && hero.ground ? 26 : hero.h
		var hy = hero.y - hh
		ctx.fillStyle = accent
		A.roundRect(ctx, hero.x, hy, hero.w, hh, 8)
		ctx.fill()
		/* head */
		ctx.fillStyle = accent
		A.roundRect(ctx, hero.x + (hero.duck && hero.ground ? 22 : 16), hy - 14, 22, 18, 7)
		ctx.fill()
		ctx.fillStyle = "#101828"
		ctx.fillRect(hero.x + (hero.duck && hero.ground ? 36 : 30), hy - 8, 4, 4)
		/* legs */
		if (hero.ground) {
			var swing = Math.sin(legT) * 6
			ctx.fillStyle = accent
			ctx.fillRect(hero.x + 6, hero.y - 6, 7, 8 + swing * 0.4)
			ctx.fillRect(hero.x + 20, hero.y - 6, 7, 8 - swing * 0.4)
		} else {
			ctx.fillStyle = accent
			ctx.fillRect(hero.x + 8, hero.y - 8, 8, 8)
		}
	}

	/* --------------------------------------------------------- wiring */
	A.input.onKey(function (code) {
		if (code === "Space" || code === "ArrowUp" || code === "KeyW") jump()
		else if (code === "KeyP") togglePause()
		else if (code === "KeyR") start()
	})
	A.onDpad(function (d) {
		if (d === "up") jump()
	})
	A.onSwipe(
		canvas,
		function (d) {
			if (d === "up") jump()
		},
		jump
	)
	canvas.addEventListener("mousedown", jump)
	A.bind("restart", start)
	A.bind("pause", togglePause)

	reset()
	mode = "ready"
	A.overlay.show({
		kicker: "Desert Dash",
		title: "How far can you run?",
		text: "Space or Up to jump, hold Down to duck under the birds. It only gets faster.",
		button: "Start running",
		hint: "Space to start",
		onAction: start
	})

	A.loop(function (dt) {
		update(dt)
		render()
	})
})()
