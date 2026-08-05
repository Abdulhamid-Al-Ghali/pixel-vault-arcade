/* Flap Quest — one-button flight through pipe gaps. */
(function () {
	"use strict"

	var A = window.Arcade
	var ID = "flappy"
	var W = 500
	var H = 700
	var GRAV = 1750
	var FLAP = -490
	var GAP = 178
	var PIPE_W = 74
	var FLOOR = 640

	var canvas = document.querySelector("[data-canvas]")
	var stage = A.stage(canvas, W, H)
	var ctx = stage.ctx
	var accent = A.accent("#7ae0d0")

	var mode, bird, pipes, score, speed, spawnX, hills, tick

	function reset() {
		bird = { x: 150, y: 300, vy: 0, r: 17, tilt: 0 }
		pipes = []
		score = 0
		speed = 208
		tick = 0
		hills = []
		for (var i = 0; i < 6; i++) {
			hills.push({ x: i * 110, h: A.rand(28, 74) })
		}
		spawnX = W + 120
		addPipe(W + 150)
		addPipe(W + 150 + 260)
		addPipe(W + 150 + 520)
		A.hud("score", 0)
		A.hud("best", A.best(ID))
	}

	function addPipe(x) {
		var gapY = A.rand(120, FLOOR - GAP - 90)
		pipes.push({ x: x, gapY: gapY, scored: false })
	}

	function start() {
		reset()
		mode = "play"
		A.overlay.hide()
		bird.vy = FLAP * 0.7
	}

	function flap() {
		if (mode !== "play") {
			start()
			return
		}
		bird.vy = FLAP
		A.sfx.tone(560, 0.07, "sine", 0.05)
	}

	function gameOver(why) {
		mode = "over"
		var record = A.saveBest(ID, score)
		A.hud("best", A.best(ID))
		A.sfx.over()
		A.overlay.show({
			kicker: record ? "New personal best" : "Down you go",
			title: score + (score === 1 ? " pipe" : " pipes"),
			text: why,
			button: "Try again",
			hint: "Space to flap",
			onAction: start
		})
	}

	function togglePause() {
		if (mode === "play") {
			mode = "pause"
			A.overlay.show({
				kicker: "Paused",
				title: score + " pipes cleared",
				button: "Resume",
				hint: "Press P to resume",
				onAction: togglePause
			})
		} else if (mode === "pause") {
			mode = "play"
			A.overlay.hide()
		}
	}

	function update(dt) {
		tick += dt
		if (mode !== "play") return

		speed = Math.min(330, speed + dt * 3.4)
		bird.vy += GRAV * dt
		bird.y += bird.vy * dt
		bird.tilt = A.clamp(bird.vy / 620, -0.5, 1.1)

		if (bird.y - bird.r < 0) {
			bird.y = bird.r
			bird.vy = 0
		}
		if (bird.y + bird.r > FLOOR) {
			A.sfx.hit()
			gameOver("You hit the ground.")
			return
		}

		for (var h = 0; h < hills.length; h++) {
			hills[h].x -= speed * 0.25 * dt
			if (hills[h].x < -120) {
				hills[h].x += 660
				hills[h].h = A.rand(28, 74)
			}
		}

		var box = {
			x: bird.x - bird.r * 0.78,
			y: bird.y - bird.r * 0.72,
			w: bird.r * 1.56,
			h: bird.r * 1.44
		}

		for (var i = pipes.length - 1; i >= 0; i--) {
			var p = pipes[i]
			p.x -= speed * dt

			if (!p.scored && p.x + PIPE_W < bird.x) {
				p.scored = true
				score++
				A.hud("score", score)
				A.sfx.eat()
			}
			if (p.x + PIPE_W < -40) {
				pipes.splice(i, 1)
				continue
			}

			var top = { x: p.x, y: 0, w: PIPE_W, h: p.gapY }
			var bot = {
				x: p.x,
				y: p.gapY + GAP,
				w: PIPE_W,
				h: FLOOR - (p.gapY + GAP)
			}
			if (A.hit(box, top) || A.hit(box, bot)) {
				A.sfx.hit()
				gameOver("Clipped a pipe. Tap in a steady rhythm.")
				return
			}
		}

		var lastX = 0
		for (var k = 0; k < pipes.length; k++) {
			if (pipes[k].x > lastX) lastX = pipes[k].x
		}
		if (lastX < W - 40) addPipe(lastX + 260)
	}

	/* ------------------------------------------------------- drawing */
	function pipe(x, y, w, h) {
		var g = ctx.createLinearGradient(x, 0, x + w, 0)
		g.addColorStop(0, "#2f8f7c")
		g.addColorStop(0.42, accent)
		g.addColorStop(1, "#1f6d5e")
		ctx.fillStyle = g
		ctx.fillRect(x, y, w, h)
		ctx.fillStyle = "rgba(255,255,255,0.14)"
		ctx.fillRect(x + 8, y, 6, h)
	}

	function render() {
		var g = ctx.createLinearGradient(0, 0, 0, H)
		g.addColorStop(0, "#0a1626")
		g.addColorStop(1, "#132c3c")
		ctx.fillStyle = g
		ctx.fillRect(0, 0, W, H)

		ctx.fillStyle = "rgba(122,224,208,0.07)"
		ctx.beginPath()
		ctx.arc(392, 118, 46, 0, 6.3)
		ctx.fill()

		ctx.fillStyle = "rgba(255,255,255,0.05)"
		for (var h = 0; h < hills.length; h++) {
			var hl = hills[h]
			ctx.beginPath()
			ctx.moveTo(hl.x - 70, FLOOR)
			ctx.quadraticCurveTo(hl.x, FLOOR - hl.h * 2.1, hl.x + 70, FLOOR)
			ctx.fill()
		}

		for (var i = 0; i < pipes.length; i++) {
			var p = pipes[i]
			pipe(p.x, 0, PIPE_W, p.gapY - 22)
			pipe(p.x - 6, p.gapY - 22, PIPE_W + 12, 22)
			pipe(p.x - 6, p.gapY + GAP, PIPE_W + 12, 22)
			pipe(p.x, p.gapY + GAP + 22, PIPE_W, FLOOR - p.gapY - GAP - 22)
		}

		/* ground */
		ctx.fillStyle = "#0d1a26"
		ctx.fillRect(0, FLOOR, W, H - FLOOR)
		ctx.fillStyle = "rgba(122,224,208,0.35)"
		ctx.fillRect(0, FLOOR, W, 3)
		ctx.fillStyle = "rgba(255,255,255,0.06)"
		var off = (tick * 60) % 44
		for (var s = -1; s < W / 44 + 1; s++) {
			ctx.fillRect(s * 44 - off, FLOOR + 14, 22, 4)
		}

		/* bird */
		ctx.save()
		ctx.translate(bird.x, bird.y)
		ctx.rotate(bird.tilt * 0.5)
		ctx.fillStyle = "#ffd45c"
		ctx.beginPath()
		ctx.ellipse(0, 0, bird.r + 3, bird.r, 0, 0, 6.3)
		ctx.fill()
		var wing = Math.sin(tick * 22) * 5
		ctx.fillStyle = "#f0a93c"
		ctx.beginPath()
		ctx.ellipse(-4, 2 + wing * 0.4, 9, 5.5, wing * 0.06, 0, 6.3)
		ctx.fill()
		ctx.fillStyle = "#ff8a5c"
		ctx.beginPath()
		ctx.moveTo(bird.r + 1, 0)
		ctx.lineTo(bird.r + 12, 3)
		ctx.lineTo(bird.r + 1, 6)
		ctx.closePath()
		ctx.fill()
		ctx.fillStyle = "#0d1a26"
		ctx.beginPath()
		ctx.arc(6, -5, 2.8, 0, 6.3)
		ctx.fill()
		ctx.restore()
	}

	/* --------------------------------------------------------- wiring */
	A.input.onKey(function (code) {
		if (code === "Space" || code === "ArrowUp" || code === "KeyW") flap()
		else if (code === "KeyP") togglePause()
		else if (code === "KeyR") start()
	})
	canvas.addEventListener("mousedown", flap)
	A.onDpad(function (d) {
		if (d === "up") flap()
	})
	A.onSwipe(canvas, null, flap)
	A.bind("restart", start)
	A.bind("pause", togglePause)

	reset()
	mode = "ready"
	A.overlay.show({
		kicker: "Flap Quest",
		title: "Mind the gap",
		text: "Space, click or tap to flap. One pipe cleared is one point — the wall never stops coming.",
		button: "Take off",
		hint: "Space to flap",
		onAction: start
	})

	A.loop(function (dt) {
		update(dt)
		render()
	})
})()
