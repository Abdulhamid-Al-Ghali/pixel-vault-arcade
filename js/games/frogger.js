/* Road Hopper — cross the traffic, then ride the logs home. */
(function () {
	"use strict"

	var A = window.Arcade
	var ID = "frogger"
	var TILE = 40
	var COLS = 16
	var ROWS = 14
	var W = COLS * TILE /* 640 */
	var H = ROWS * TILE /* 560 */
	var START_ROW = 12
	var GOAL_ROW = 0
	var MEDIAN = 6
	var CAR_COLORS = ["#ff6b7a", "#ffd45c", "#6bc4ff", "#c58cff", "#ff9f5c"]

	var canvas = document.querySelector("[data-canvas]")
	var stage = A.stage(canvas, W, H)
	var ctx = stage.ctx
	var accent = A.accent("#b58cff")

	var mode, lanes, player, lives, score, level, best, reached, timeLeft, hop, msg, msgT

	function buildLanes() {
		lanes = []
		var boost = 1 + (level - 1) * 0.16
		var r
		/* river rows 1..5 : logs to ride */
		for (r = 1; r <= 5; r++) {
			var dirW = r % 2 === 0 ? 1 : -1
			var lw = A.randInt(2, 4) * TILE
			var gap = A.rand(2.1, 3.2) * TILE
			var items = []
			var x = A.rand(-W, 0)
			while (x < W + lw) {
				items.push({ x: x, w: lw })
				x += lw + gap
			}
			lanes.push({
				row: r,
				kind: "log",
				v: dirW * A.rand(46, 82) * boost,
				items: items,
				span: x
			})
		}
		/* road rows 7..11 : cars to dodge */
		for (r = 7; r <= 11; r++) {
			var dirC = r % 2 === 0 ? -1 : 1
			var cw = A.randInt(1, 2) * TILE + 12
			var cgap = A.rand(2.4, 4) * TILE
			var cars = []
			var cx = A.rand(-W, 0)
			while (cx < W + cw) {
				cars.push({ x: cx, w: cw, c: A.pick(CAR_COLORS) })
				cx += cw + cgap
			}
			lanes.push({
				row: r,
				kind: "car",
				v: dirC * A.rand(64, 128) * boost,
				items: cars,
				span: cx
			})
		}
	}

	function laneAt(row) {
		for (var i = 0; i < lanes.length; i++) {
			if (lanes[i].row === row) return lanes[i]
		}
		return null
	}

	function placePlayer() {
		player = {
			row: START_ROW,
			px: Math.floor(COLS / 2) * TILE,
			hopT: 0
		}
		reached = START_ROW
		timeLeft = 32
	}

	function reset() {
		lives = 3
		score = 0
		level = 1
		msg = ""
		msgT = 0
		buildLanes()
		placePlayer()
		paintHud()
	}

	function paintHud() {
		A.hud("score", score)
		A.hud("best", A.best(ID))
		A.hud("lives", lives)
		A.hud("level", level)
	}

	function flash(text) {
		msg = text
		msgT = 1.4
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
			kicker: record ? "New personal best" : "Out of lives",
			title: score + " points",
			text: "You made it to level " + level + ". Ride the logs, do not swim.",
			button: "Play again",
			hint: "Arrows to hop",
			onAction: start
		})
	}

	function die(why) {
		lives--
		A.sfx.hit()
		paintHud()
		if (lives <= 0) {
			gameOver()
			return
		}
		flash(why)
		placePlayer()
	}

	function home() {
		score += 120 + Math.max(0, Math.floor(timeLeft) * 3)
		level++
		A.sfx.power()
		flash("Home! Level " + level)
		buildLanes()
		placePlayer()
		paintHud()
	}

	function move(dx, dy) {
		if (mode !== "play") {
			if (mode !== "pause") start()
			return
		}
		var nrow = A.clamp(player.row + dy, 0, ROWS - 1)
		var npx = A.clamp(player.px + dx * TILE, 0, W - TILE)
		player.row = nrow
		player.px = npx
		player.hopT = 0.16
		A.sfx.tone(dy < 0 ? 640 : 460, 0.05, "square", 0.04)

		if (dy < 0 && player.row < reached) {
			reached = player.row
			score += 12
			paintHud()
		}
		if (player.row === GOAL_ROW) home()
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

	function update(dt) {
		if (msgT > 0) msgT -= dt
		if (mode !== "play") return
		if (player.hopT > 0) player.hopT -= dt

		timeLeft -= dt
		A.hud("time", Math.max(0, Math.ceil(timeLeft)) + "s")
		if (timeLeft <= 0) {
			die("Out of time")
			return
		}

		for (var i = 0; i < lanes.length; i++) {
			var lane = lanes[i]
			for (var j = 0; j < lane.items.length; j++) {
				var it = lane.items[j]
				it.x += lane.v * dt
				if (lane.v > 0 && it.x > W + 30) it.x -= lane.span + 60
				if (lane.v < 0 && it.x + it.w < -30) it.x += lane.span + 60
			}
		}

		var cur = laneAt(player.row)
		var body = { x: player.px + 7, y: player.row * TILE + 7, w: TILE - 14, h: TILE - 14 }

		if (cur && cur.kind === "car") {
			for (var c = 0; c < cur.items.length; c++) {
				var car = cur.items[c]
				if (
					A.hit(body, {
						x: car.x + 3,
						y: player.row * TILE + 8,
						w: car.w - 6,
						h: TILE - 16
					})
				) {
					die("Squashed")
					return
				}
			}
		} else if (cur && cur.kind === "log") {
			var onLog = null
			var centre = player.px + TILE / 2
			for (var l = 0; l < cur.items.length; l++) {
				var log = cur.items[l]
				if (centre >= log.x && centre <= log.x + log.w) {
					onLog = log
					break
				}
			}
			if (!onLog) {
				die("You fell in the water")
				return
			}
			player.px += cur.v * dt
			if (player.px < -6 || player.px > W - TILE + 6) {
				die("Swept off the edge")
				return
			}
			player.px = A.clamp(player.px, 0, W - TILE)
		}
	}

	/* ------------------------------------------------------- drawing */
	function render() {
		ctx.fillStyle = "#0a1424"
		ctx.fillRect(0, 0, W, H)

		/* zones */
		ctx.fillStyle = "#123047"
		ctx.fillRect(0, TILE, W, 5 * TILE) /* river */
		ctx.fillStyle = "#141b2b"
		ctx.fillRect(0, 7 * TILE, W, 5 * TILE) /* road */
		ctx.fillStyle = "#16382c"
		ctx.fillRect(0, GOAL_ROW * TILE, W, TILE)
		ctx.fillRect(0, MEDIAN * TILE, W, TILE)
		ctx.fillRect(0, START_ROW * TILE, W, TILE * 2)

		/* goal bank markers */
		ctx.fillStyle = accent
		for (var g = 0; g < COLS; g += 3) {
			A.roundRect(ctx, g * TILE + 8, 10, TILE - 16, TILE - 20, 4)
			ctx.fill()
		}
		ctx.fillStyle = "rgba(234,240,255,0.55)"
		ctx.font = "600 13px ui-sans-serif, system-ui, sans-serif"
		ctx.textAlign = "center"
		ctx.fillText("SAFE", W / 2, MEDIAN * TILE + 25)

		/* lane dashes on the road */
		ctx.fillStyle = "rgba(255,255,255,0.09)"
		for (var r = 8; r <= 11; r++) {
			for (var d = 0; d < COLS; d++) {
				ctx.fillRect(d * TILE + 8, r * TILE - 1, 22, 2)
			}
		}

		for (var i = 0; i < lanes.length; i++) {
			var lane = lanes[i]
			var y = lane.row * TILE
			for (var j = 0; j < lane.items.length; j++) {
				var it = lane.items[j]
				if (lane.kind === "log") {
					ctx.fillStyle = "#7a5230"
					A.roundRect(ctx, it.x, y + 7, it.w, TILE - 14, 9)
					ctx.fill()
					ctx.fillStyle = "rgba(0,0,0,0.22)"
					for (var k = 1; k < it.w / TILE; k++) {
						ctx.fillRect(it.x + k * TILE, y + 9, 2, TILE - 18)
					}
				} else {
					ctx.fillStyle = it.c
					A.roundRect(ctx, it.x, y + 8, it.w, TILE - 16, 6)
					ctx.fill()
					ctx.fillStyle = "rgba(4,8,16,0.42)"
					ctx.fillRect(it.x + (lane.v > 0 ? it.w - 16 : 8), y + 13, 8, TILE - 26)
					ctx.fillStyle = "rgba(255,255,255,0.7)"
					var lx = lane.v > 0 ? it.x + it.w - 4 : it.x
					ctx.fillRect(lx, y + 12, 4, 5)
					ctx.fillRect(lx, y + TILE - 17, 4, 5)
				}
			}
		}

		/* hopper */
		var lift = player.hopT > 0 ? -4 : 0
		var px = player.px
		var py = player.row * TILE + lift
		ctx.fillStyle = "#4ee08a"
		A.roundRect(ctx, px + 8, py + 9, TILE - 16, TILE - 18, 8)
		ctx.fill()
		ctx.fillStyle = "#2fa163"
		ctx.fillRect(px + 6, py + 13, 5, 8)
		ctx.fillRect(px + TILE - 11, py + 13, 5, 8)
		ctx.fillStyle = "#04120c"
		ctx.beginPath()
		ctx.arc(px + 15, py + 17, 2.6, 0, 6.3)
		ctx.arc(px + TILE - 15, py + 17, 2.6, 0, 6.3)
		ctx.fill()

		if (msgT > 0 && msg) {
			ctx.globalAlpha = Math.min(1, msgT)
			ctx.fillStyle = "rgba(4,8,16,0.78)"
			A.roundRect(ctx, W / 2 - 108, H / 2 - 26, 216, 46, 10)
			ctx.fill()
			ctx.fillStyle = "#eaf0ff"
			ctx.font = "700 17px ui-sans-serif, system-ui, sans-serif"
			ctx.textAlign = "center"
			ctx.fillText(msg, W / 2, H / 2 + 4)
			ctx.globalAlpha = 1
		}
	}

	/* --------------------------------------------------------- wiring */
	A.input.onKey(function (code) {
		if (code === "ArrowUp" || code === "KeyW") move(0, -1)
		else if (code === "ArrowDown" || code === "KeyS") move(0, 1)
		else if (code === "ArrowLeft" || code === "KeyA") move(-1, 0)
		else if (code === "ArrowRight" || code === "KeyD") move(1, 0)
		else if (code === "KeyP") togglePause()
		else if (code === "KeyR") start()
		else if (code === "Space" && mode !== "play") start()
	})
	function byName(d) {
		if (d === "up") move(0, -1)
		if (d === "down") move(0, 1)
		if (d === "left") move(-1, 0)
		if (d === "right") move(1, 0)
	}
	A.onDpad(byName)
	A.onSwipe(canvas, byName, function () {
		if (mode !== "play") start()
	})
	A.bind("restart", start)
	A.bind("pause", togglePause)

	reset()
	mode = "ready"
	A.hud("time", "32s")
	A.overlay.show({
		kicker: "Road Hopper",
		title: "Cross the road, ride the logs",
		text: "Arrows or WASD to hop one square at a time. Cars kill on contact, and the water only holds you if you are standing on a log.",
		button: "Start hopping",
		hint: "Space to start",
		onAction: start
	})

	A.loop(function (dt) {
		update(dt)
		render()
	})
})()
