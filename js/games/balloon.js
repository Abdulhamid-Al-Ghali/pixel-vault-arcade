/* Sky Drifter — hot air balloon climb: steer, burn fuel, dodge, collect. */
(function () {
	"use strict"

	var A = window.Arcade
	var ID = "balloon"
	var W = 560
	var H = 760

	var canvas = document.querySelector("[data-canvas]")
	var stage = A.stage(canvas, W, H)
	var ctx = stage.ctx
	var accent = A.accent("#ff8a5c")

	var mode, ball, climb, alt, fuel, spawnT, things, stars, wind, windT, burn, best

	function reset() {
		ball = { x: W / 2, y: H * 0.68, vx: 0, r: 26 }
		climb = 165
		alt = 0
		fuel = 100
		spawnT = 0.7
		things = []
		stars = []
		wind = 0
		windT = 3
		burn = 0
		for (var i = 0; i < 46; i++) {
			stars.push({ x: A.rand(0, W), y: A.rand(0, H), r: A.rand(0.6, 1.7) })
		}
		A.hud("score", 0)
		A.hud("best", A.best(ID))
		A.hud("fuel", "100%")
	}

	function spawn() {
		var roll = Math.random()
		var x = A.rand(46, W - 46)
		if (roll < 0.4) {
			things.push({ kind: "bird", x: x, y: -40, r: 17, vx: A.rand(-70, 70), f: 0 })
		} else if (roll < 0.72) {
			things.push({ kind: "storm", x: x, y: -70, r: 44, vx: A.rand(-22, 22), f: 0 })
		} else if (roll < 0.9) {
			things.push({ kind: "fuel", x: x, y: -34, r: 15, vx: 0, f: 0 })
		} else {
			things.push({ kind: "gem", x: x, y: -32, r: 14, vx: 0, f: 0 })
		}
	}

	function start() {
		reset()
		mode = "play"
		A.overlay.hide()
	}

	function gameOver(why) {
		mode = "over"
		var score = Math.floor(alt)
		var record = A.saveBest(ID, score)
		A.hud("best", A.best(ID))
		A.sfx.over()
		A.overlay.show({
			kicker: record ? "New altitude record" : "Grounded",
			title: score + " m",
			text: why,
			button: "Fly again",
			hint: "Space to launch",
			onAction: start
		})
	}

	function togglePause() {
		if (mode === "play") {
			mode = "pause"
			A.overlay.show({
				kicker: "Paused",
				title: Math.floor(alt) + " m",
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
		if (mode !== "play") return

		/* burner: faster climb, burns fuel */
		var burning = A.input.isDown("Space", "ArrowUp", "KeyW") && fuel > 0
		burn = burning ? Math.min(1, burn + dt * 6) : Math.max(0, burn - dt * 4)
		if (burning) fuel = Math.max(0, fuel - dt * 16)
		else fuel = Math.min(100, fuel + dt * 2.4)

		var rate = climb * (burning ? 1.85 : 1)
		alt += (rate * dt) / 9
		climb = Math.min(430, climb + dt * 5.5)
		A.hud("score", Math.floor(alt))
		A.hud("fuel", Math.round(fuel) + "%")

		/* steering + wind drift */
		windT -= dt
		if (windT <= 0) {
			wind = A.rand(-46, 46)
			windT = A.rand(2.6, 5)
		}
		var dir = A.input.dir().x
		ball.vx += dir * 620 * dt + wind * dt
		ball.vx *= 0.93
		ball.vx = A.clamp(ball.vx, -280, 280)
		ball.x += ball.vx * dt
		if (ball.x < ball.r + 6) {
			ball.x = ball.r + 6
			ball.vx = 0
		}
		if (ball.x > W - ball.r - 6) {
			ball.x = W - ball.r - 6
			ball.vx = 0
		}

		/* world scrolls down as we climb */
		var scroll = rate * dt
		for (var s = 0; s < stars.length; s++) {
			stars[s].y += scroll * 0.28
			if (stars[s].y > H) {
				stars[s].y = -2
				stars[s].x = A.rand(0, W)
			}
		}

		spawnT -= dt
		if (spawnT <= 0) {
			spawn()
			spawnT = A.rand(0.5, 1.05) * (200 / climb) + 0.34
		}

		for (var i = things.length - 1; i >= 0; i--) {
			var t = things[i]
			t.y += scroll
			t.x += t.vx * dt
			t.f += dt * 9
			if (t.x < t.r || t.x > W - t.r) t.vx *= -1
			if (t.y > H + 90) {
				things.splice(i, 1)
				continue
			}
			var dx = t.x - ball.x
			var dy = t.y - ball.y
			var near = Math.sqrt(dx * dx + dy * dy) < t.r + ball.r * 0.82
			if (!near) continue

			if (t.kind === "fuel") {
				fuel = Math.min(100, fuel + 30)
				alt += 12
				A.sfx.eat()
				things.splice(i, 1)
			} else if (t.kind === "gem") {
				alt += 45
				A.sfx.power()
				things.splice(i, 1)
			} else {
				A.sfx.hit()
				gameOver(
					t.kind === "bird"
						? "A bird punctured the envelope."
						: "A storm cloud tore the balloon apart."
				)
				return
			}
		}
	}

	/* ------------------------------------------------------- drawing */
	function render() {
		var shade = A.clamp(alt / 2600, 0, 1)
		var g = ctx.createLinearGradient(0, 0, 0, H)
		g.addColorStop(0, shade > 0.5 ? "#050813" : "#0a1428")
		g.addColorStop(1, shade > 0.5 ? "#0b1224" : "#16294a")
		ctx.fillStyle = g
		ctx.fillRect(0, 0, W, H)

		ctx.fillStyle = "rgba(255,255,255," + (0.16 + shade * 0.4) + ")"
		for (var s = 0; s < stars.length; s++) {
			ctx.beginPath()
			ctx.arc(stars[s].x, stars[s].y, stars[s].r, 0, 6.3)
			ctx.fill()
		}

		for (var i = 0; i < things.length; i++) {
			var t = things[i]
			if (t.kind === "storm") {
				ctx.fillStyle = "rgba(120,134,168,0.32)"
				ctx.beginPath()
				ctx.ellipse(t.x, t.y, t.r, t.r * 0.62, 0, 0, 6.3)
				ctx.ellipse(t.x - t.r * 0.5, t.y + 6, t.r * 0.58, t.r * 0.44, 0, 0, 6.3)
				ctx.ellipse(t.x + t.r * 0.52, t.y + 5, t.r * 0.6, t.r * 0.46, 0, 0, 6.3)
				ctx.fill()
				ctx.strokeStyle = "rgba(255,220,120,0.7)"
				ctx.lineWidth = 2
				ctx.beginPath()
				ctx.moveTo(t.x - 4, t.y + t.r * 0.5)
				ctx.lineTo(t.x + 3, t.y + t.r * 0.78)
				ctx.lineTo(t.x - 2, t.y + t.r * 0.82)
				ctx.stroke()
			} else if (t.kind === "bird") {
				var up = Math.sin(t.f) > 0
				ctx.fillStyle = "#d7dff2"
				ctx.beginPath()
				ctx.ellipse(t.x, t.y, 13, 6, 0, 0, 6.3)
				ctx.fill()
				ctx.beginPath()
				ctx.moveTo(t.x - 10, t.y)
				ctx.lineTo(t.x, up ? t.y - 16 : t.y + 16)
				ctx.lineTo(t.x + 10, t.y)
				ctx.closePath()
				ctx.fill()
			} else if (t.kind === "fuel") {
				ctx.fillStyle = "#5ad1a0"
				A.roundRect(ctx, t.x - 11, t.y - 14, 22, 28, 5)
				ctx.fill()
				ctx.fillStyle = "#06281c"
				ctx.fillRect(t.x - 5, t.y - 6, 10, 3)
				ctx.fillRect(t.x - 2, t.y - 11, 4, 4)
			} else {
				ctx.fillStyle = "#ffd45c"
				ctx.save()
				ctx.translate(t.x, t.y)
				ctx.rotate(t.f * 0.2)
				ctx.beginPath()
				for (var p = 0; p < 5; p++) {
					var a1 = (p / 5) * 6.283 - 1.57
					var a2 = a1 + 0.628
					ctx.lineTo(Math.cos(a1) * 14, Math.sin(a1) * 14)
					ctx.lineTo(Math.cos(a2) * 6, Math.sin(a2) * 6)
				}
				ctx.closePath()
				ctx.fill()
				ctx.restore()
			}
		}

		/* balloon */
		var bx = ball.x
		var by = ball.y
		if (burn > 0.05) {
			ctx.fillStyle = "rgba(255,170,70," + (0.28 * burn).toFixed(2) + ")"
			ctx.beginPath()
			ctx.ellipse(bx, by + 44, 10 + burn * 6, 18 + burn * 14, 0, 0, 6.3)
			ctx.fill()
		}
		ctx.strokeStyle = "rgba(255,255,255,0.35)"
		ctx.lineWidth = 1.4
		ctx.beginPath()
		ctx.moveTo(bx - 13, by + 16)
		ctx.lineTo(bx - 9, by + 34)
		ctx.moveTo(bx + 13, by + 16)
		ctx.lineTo(bx + 9, by + 34)
		ctx.stroke()

		var bg = ctx.createLinearGradient(bx - 26, by - 30, bx + 26, by + 22)
		bg.addColorStop(0, "#ffd0a8")
		bg.addColorStop(0.45, accent)
		bg.addColorStop(1, "#b4452c")
		ctx.fillStyle = bg
		ctx.beginPath()
		ctx.moveTo(bx, by + 20)
		ctx.bezierCurveTo(bx - 34, by + 4, bx - 30, by - 34, bx, by - 32)
		ctx.bezierCurveTo(bx + 30, by - 34, bx + 34, by + 4, bx, by + 20)
		ctx.fill()
		ctx.fillStyle = "rgba(0,0,0,0.16)"
		ctx.fillRect(bx - 3, by - 31, 6, 50)
		ctx.fillStyle = "#7b4a24"
		A.roundRect(ctx, bx - 11, by + 33, 22, 16, 4)
		ctx.fill()

		/* fuel bar */
		ctx.fillStyle = "rgba(255,255,255,0.1)"
		A.roundRect(ctx, 18, H - 30, W - 36, 10, 5)
		ctx.fill()
		ctx.fillStyle = fuel < 25 ? "#ff6b7a" : "#5ad1a0"
		A.roundRect(ctx, 18, H - 30, (W - 36) * (fuel / 100), 10, 5)
		ctx.fill()
	}

	/* --------------------------------------------------------- wiring */
	A.input.onKey(function (code) {
		if (code === "KeyP") togglePause()
		else if (code === "KeyR") start()
		else if (code === "Space" && mode !== "play") start()
	})
	var hold = 0
	A.onDpad(function (d) {
		if (d === "left") ball.vx -= 150
		if (d === "right") ball.vx += 150
		if (d === "up") hold = 1
	})
	A.onSwipe(
		canvas,
		function (d) {
			if (d === "left") ball.vx -= 170
			if (d === "right") ball.vx += 170
		},
		function () {
			if (mode !== "play") start()
		}
	)
	A.bind("restart", start)
	A.bind("pause", togglePause)

	reset()
	mode = "ready"
	A.overlay.show({
		kicker: "Sky Drifter",
		title: "Ride the thermals",
		text: "Left / Right to steer. Hold Space to fire the burner and climb faster — it eats fuel, so grab the green canisters.",
		button: "Launch",
		hint: "Space to launch",
		onAction: start
	})

	A.loop(function (dt) {
		update(dt)
		render()
	})
})()
