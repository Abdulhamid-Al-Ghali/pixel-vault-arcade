/* Brick Breaker — paddle, ball, multi-hit bricks, endless levels. */
(function () {
	"use strict"

	var A = window.Arcade
	var ID = "breakout"
	var W = 800
	var H = 560
	var COLS = 10
	var PAD_Y = 512
	var TIERS = ["#6bc4ff", "#8f9bff", "#ffd45c", "#ff8a5c"]

	var canvas = document.querySelector("[data-canvas]")
	var stage = A.stage(canvas, W, H)
	var ctx = stage.ctx
	var accent = A.accent("#6bc4ff")

	var mode, paddle, ball, bricks, score, lives, level, stuck, shake

	function buildLevel() {
		bricks = []
		var rows = Math.min(7, 4 + Math.floor(level / 2))
		var bw = (W - 60) / COLS
		var bh = 26
		for (var r = 0; r < rows; r++) {
			for (var c = 0; c < COLS; c++) {
				if (level > 2 && (r + c) % 9 === 4) continue /* gaps in later levels */
				var hp = 1 + Math.floor((rows - r - 1) / 2)
				if (hp > 3) hp = 3
				bricks.push({
					x: 30 + c * bw,
					y: 82 + r * (bh + 8),
					w: bw - 6,
					h: bh,
					hp: hp,
					max: hp
				})
			}
		}
	}

	function resetBall() {
		stuck = true
		ball = {
			x: paddle.x + paddle.w / 2,
			y: PAD_Y - 14,
			vx: 0,
			vy: 0,
			r: 8,
			speed: 330 + level * 22
		}
	}

	function reset() {
		score = 0
		lives = 3
		level = 1
		shake = 0
		paddle = { x: W / 2 - 58, w: 116, h: 14 }
		buildLevel()
		resetBall()
		paintHud()
	}

	function paintHud() {
		A.hud("score", score)
		A.hud("best", A.best(ID))
		A.hud("lives", lives)
		A.hud("level", level)
	}

	function launch() {
		if (mode !== "play") {
			start()
			return
		}
		if (!stuck) return
		stuck = false
		var angle = -Math.PI / 2 + A.rand(-0.4, 0.4)
		ball.vx = Math.cos(angle) * ball.speed
		ball.vy = Math.sin(angle) * ball.speed
		A.sfx.blip()
	}

	function start() {
		reset()
		mode = "play"
		A.overlay.hide()
	}

	function gameOver() {
		mode = "over"
		var record = A.saveBest(ID, score)
		paintHud()
		A.sfx.over()
		A.overlay.show({
			kicker: record ? "New personal best" : "Game over",
			title: score + " points",
			text: "You cleared " + (level - 1) + " full level(s).",
			button: "Play again",
			hint: "Space to serve",
			onAction: start
		})
	}

	function nextLevel() {
		level++
		buildLevel()
		resetBall()
		paintHud()
		A.sfx.power()
		mode = "between"
		A.overlay.show({
			kicker: "Level cleared",
			title: "Level " + level,
			text: "The ball gets quicker and the wall gets denser.",
			button: "Continue",
			hint: "Space to continue",
			onAction: function () {
				mode = "play"
				A.overlay.hide()
			}
		})
	}

	function togglePause() {
		if (mode === "play") {
			mode = "pause"
			A.overlay.show({
				kicker: "Paused",
				title: score + " points",
				button: "Resume",
				hint: "Press P to resume",
				onAction: togglePause
			})
		} else if (mode === "pause") {
			mode = "play"
			A.overlay.hide()
		}
	}

	function movePaddleTo(cx) {
		paddle.x = A.clamp(cx - paddle.w / 2, 8, W - paddle.w - 8)
	}

	function update(dt) {
		if (mode !== "play") return
		if (shake > 0) shake = Math.max(0, shake - dt * 4)

		var d = A.input.dir().x
		if (d) paddle.x = A.clamp(paddle.x + d * 620 * dt, 8, W - paddle.w - 8)

		if (stuck) {
			ball.x = paddle.x + paddle.w / 2
			ball.y = PAD_Y - 14
			return
		}

		/* step in slices so fast balls never tunnel through bricks */
		var steps = Math.ceil((Math.abs(ball.vx) + Math.abs(ball.vy)) * dt / 6) || 1
		var sdt = dt / steps
		for (var s = 0; s < steps; s++) {
			ball.x += ball.vx * sdt
			ball.y += ball.vy * sdt

			if (ball.x < ball.r + 6) {
				ball.x = ball.r + 6
				ball.vx = Math.abs(ball.vx)
				A.sfx.blip()
			} else if (ball.x > W - ball.r - 6) {
				ball.x = W - ball.r - 6
				ball.vx = -Math.abs(ball.vx)
				A.sfx.blip()
			}
			if (ball.y < ball.r + 6) {
				ball.y = ball.r + 6
				ball.vy = Math.abs(ball.vy)
				A.sfx.blip()
			}

			/* paddle */
			if (
				ball.vy > 0 &&
				ball.y + ball.r >= PAD_Y &&
				ball.y + ball.r <= PAD_Y + paddle.h + 10 &&
				ball.x >= paddle.x - 4 &&
				ball.x <= paddle.x + paddle.w + 4
			) {
				var rel = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2)
				var ang = -Math.PI / 2 + A.clamp(rel, -1, 1) * 1.05
				ball.speed = Math.min(760, ball.speed + 6)
				ball.vx = Math.cos(ang) * ball.speed
				ball.vy = Math.sin(ang) * ball.speed
				ball.y = PAD_Y - ball.r - 1
				A.sfx.tone(420, 0.05, "square", 0.045)
			}

			/* bricks */
			for (var i = bricks.length - 1; i >= 0; i--) {
				var b = bricks[i]
				if (
					ball.x + ball.r < b.x ||
					ball.x - ball.r > b.x + b.w ||
					ball.y + ball.r < b.y ||
					ball.y - ball.r > b.y + b.h
				) {
					continue
				}
				/* bounce on the shallower penetration axis */
				var overlapX = Math.min(
					ball.x + ball.r - b.x,
					b.x + b.w - (ball.x - ball.r)
				)
				var overlapY = Math.min(
					ball.y + ball.r - b.y,
					b.y + b.h - (ball.y - ball.r)
				)
				if (overlapX < overlapY) ball.vx *= -1
				else ball.vy *= -1

				b.hp--
				shake = 0.6
				if (b.hp <= 0) {
					score += 10 * b.max
					bricks.splice(i, 1)
					A.sfx.eat()
				} else {
					score += 3
					A.sfx.tone(320, 0.05, "square", 0.04)
				}
				paintHud()
				break
			}

			/* lost the ball */
			if (ball.y - ball.r > H) {
				lives--
				paintHud()
				A.sfx.hit()
				if (lives <= 0) {
					gameOver()
					return
				}
				resetBall()
				return
			}

			if (!bricks.length) {
				nextLevel()
				return
			}
		}
	}

	/* ------------------------------------------------------- drawing */
	function render() {
		ctx.save()
		if (shake > 0) {
			ctx.translate(A.rand(-1, 1) * shake * 2, A.rand(-1, 1) * shake * 2)
		}
		ctx.fillStyle = "#05080f"
		ctx.fillRect(-4, -4, W + 8, H + 8)

		ctx.strokeStyle = "rgba(255,255,255,0.05)"
		ctx.lineWidth = 2
		ctx.strokeRect(6, 6, W - 12, H - 12)

		for (var i = 0; i < bricks.length; i++) {
			var b = bricks[i]
			var col = TIERS[(b.max - 1 + (b.max - b.hp)) % TIERS.length]
			ctx.fillStyle = col
			ctx.globalAlpha = 0.4 + 0.6 * (b.hp / b.max)
			A.roundRect(ctx, b.x, b.y, b.w, b.h, 6)
			ctx.fill()
			ctx.globalAlpha = 1
			ctx.fillStyle = "rgba(255,255,255,0.16)"
			ctx.fillRect(b.x + 4, b.y + 4, b.w - 8, 3)
			if (b.hp > 1) {
				ctx.fillStyle = "rgba(4,8,16,0.55)"
				ctx.font = "bold 12px ui-monospace, monospace"
				ctx.textAlign = "center"
				ctx.fillText(String(b.hp), b.x + b.w / 2, b.y + b.h / 2 + 4)
			}
		}

		/* paddle */
		var pg = ctx.createLinearGradient(paddle.x, 0, paddle.x + paddle.w, 0)
		pg.addColorStop(0, "#ffffff")
		pg.addColorStop(0.5, accent)
		pg.addColorStop(1, "#ffffff")
		ctx.fillStyle = pg
		A.roundRect(ctx, paddle.x, PAD_Y, paddle.w, paddle.h, 7)
		ctx.fill()

		/* ball */
		ctx.save()
		ctx.shadowColor = accent
		ctx.shadowBlur = 18
		ctx.fillStyle = "#ffffff"
		ctx.beginPath()
		ctx.arc(ball.x, ball.y, ball.r, 0, 6.3)
		ctx.fill()
		ctx.restore()

		if (stuck && mode === "play") {
			ctx.fillStyle = "rgba(234,240,255,0.6)"
			ctx.font = "600 15px ui-sans-serif, system-ui, sans-serif"
			ctx.textAlign = "center"
			ctx.fillText("Press Space to serve", W / 2, PAD_Y - 46)
		}
		ctx.restore()
	}

	/* --------------------------------------------------------- wiring */
	A.input.onKey(function (code) {
		if (code === "Space") launch()
		else if (code === "KeyP") togglePause()
		else if (code === "KeyR") start()
	})
	canvas.addEventListener("mousemove", function (e) {
		var rect = canvas.getBoundingClientRect()
		movePaddleTo(((e.clientX - rect.left) / rect.width) * W)
	})
	canvas.addEventListener(
		"touchmove",
		function (e) {
			var rect = canvas.getBoundingClientRect()
			var t = e.touches[0]
			movePaddleTo(((t.clientX - rect.left) / rect.width) * W)
			e.preventDefault()
		},
		{ passive: false }
	)
	canvas.addEventListener("mousedown", launch)
	A.onDpad(function (d) {
		if (d === "left") paddle.x = A.clamp(paddle.x - 54, 8, W - paddle.w - 8)
		if (d === "right") paddle.x = A.clamp(paddle.x + 54, 8, W - paddle.w - 8)
		if (d === "up") launch()
	})
	A.onSwipe(canvas, null, launch)
	A.bind("restart", start)
	A.bind("pause", togglePause)

	reset()
	mode = "ready"
	A.overlay.show({
		kicker: "Brick Breaker",
		title: "Clear the wall",
		text: "Mouse or Left / Right to move, Space to serve. Coloured bricks take more than one hit.",
		button: "Start game",
		hint: "Space to start",
		onAction: start
	})

	A.loop(function (dt) {
		update(dt)
		render()
	})
})()
