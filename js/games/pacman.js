/* Maze Muncher — Pac-Man style chase.
   The maze is generated fresh each level (randomised DFS + braiding),
   so every corridor is guaranteed reachable and loops keep it playable. */
(function () {
	"use strict"

	var A = window.Arcade
	var ID = "pacman"
	var GW = 19 /* must be odd */
	var GH = 21 /* must be odd */
	var TILE = 28
	var W = GW * TILE
	var H = GH * TILE

	var WALL = 0
	var OPEN = 1

	var canvas = document.querySelector("[data-canvas]")
	var stage = A.stage(canvas, W, H)
	var ctx = stage.ctx
	var accent = A.accent("#ffd93d")

	var GHOSTS = [
		{ name: "blinky", color: "#ff6b7a", corner: { x: GW - 2, y: 1 }, delay: 0 },
		{ name: "pinky", color: "#ffa8d8", corner: { x: 1, y: 1 }, delay: 2.5 },
		{ name: "inky", color: "#6bd5ff", corner: { x: GW - 2, y: GH - 2 }, delay: 5 },
		{ name: "clyde", color: "#ffb861", corner: { x: 1, y: GH - 2 }, delay: 8 }
	]

	var DIRS = [
		{ x: 1, y: 0 },
		{ x: -1, y: 0 },
		{ x: 0, y: 1 },
		{ x: 0, y: -1 }
	]

	var grid, dots, mode, score, lives, level, pellets
	var pac, ghosts, house, modeTimer, modeIndex, fright, chain, phase, startCell

	/* =============================================== maze generation */
	function blankGrid() {
		var g = []
		for (var y = 0; y < GH; y++) {
			var row = []
			for (var x = 0; x < GW; x++) row.push(WALL)
			g.push(row)
		}
		return g
	}

	function inBounds(x, y) {
		return x >= 0 && x < GW && y >= 0 && y < GH
	}

	function isOpen(x, y) {
		return inBounds(x, y) && grid[y][x] === OPEN
	}

	function carveMaze() {
		grid = blankGrid()
		var stack = [{ x: 1, y: 1 }]
		grid[1][1] = OPEN

		while (stack.length) {
			var cur = stack[stack.length - 1]
			var options = []
			for (var d = 0; d < DIRS.length; d++) {
				var nx = cur.x + DIRS[d].x * 2
				var ny = cur.y + DIRS[d].y * 2
				if (nx > 0 && nx < GW - 1 && ny > 0 && ny < GH - 1 && grid[ny][nx] === WALL) {
					options.push({ x: nx, y: ny, d: DIRS[d] })
				}
			}
			if (!options.length) {
				stack.pop()
				continue
			}
			var pickOne = A.pick(options)
			grid[cur.y + pickOne.d.y][cur.x + pickOne.d.x] = OPEN
			grid[pickOne.y][pickOne.x] = OPEN
			stack.push({ x: pickOne.x, y: pickOne.y })
		}
	}

	/* Remove dead ends so the maze has loops to run around. */
	function braid() {
		for (var y = 1; y < GH - 1; y++) {
			for (var x = 1; x < GW - 1; x++) {
				if (grid[y][x] !== OPEN) continue
				var open = []
				var closed = []
				for (var d = 0; d < DIRS.length; d++) {
					var nx = x + DIRS[d].x
					var ny = y + DIRS[d].y
					if (!inBounds(nx, ny)) continue
					if (grid[ny][nx] === OPEN) open.push(DIRS[d])
					else if (
						nx > 0 &&
						nx < GW - 1 &&
						ny > 0 &&
						ny < GH - 1 &&
						isOpen(x + DIRS[d].x * 2, y + DIRS[d].y * 2)
					) {
						closed.push(DIRS[d])
					}
				}
				if (open.length <= 1 && closed.length) {
					var cut = A.pick(closed)
					grid[y + cut.y][x + cut.x] = OPEN
				}
			}
		}
	}

	function openHouse() {
		var cx = Math.floor(GW / 2)
		var cy = Math.floor(GH / 2)
		house = { x: cx, y: cy }
		for (var y = cy - 1; y <= cy + 1; y++) {
			for (var x = cx - 1; x <= cx + 1; x++) {
				if (inBounds(x, y)) grid[y][x] = OPEN
			}
		}
	}

	function inHouse(x, y) {
		return Math.abs(x - house.x) <= 1 && Math.abs(y - house.y) <= 1
	}

	function nearestOpen(tx, ty) {
		var best = null
		var bestD = Infinity
		for (var y = 1; y < GH - 1; y++) {
			for (var x = 1; x < GW - 1; x++) {
				if (grid[y][x] !== OPEN || inHouse(x, y)) continue
				var d = (x - tx) * (x - tx) + (y - ty) * (y - ty)
				if (d < bestD) {
					bestD = d
					best = { x: x, y: y }
				}
			}
		}
		return best || { x: 1, y: 1 }
	}

	function scatterDots() {
		dots = []
		pellets = 0
		for (var y = 0; y < GH; y++) {
			var row = []
			for (var x = 0; x < GW; x++) row.push(0)
			dots.push(row)
		}
		for (var yy = 1; yy < GH - 1; yy++) {
			for (var xx = 1; xx < GW - 1; xx++) {
				if (grid[yy][xx] !== OPEN) continue
				if (inHouse(xx, yy)) continue
				if (xx === startCell.x && yy === startCell.y) continue
				dots[yy][xx] = 1
				pellets++
			}
		}
		/* power pellets in the four corners */
		var spots = [
			nearestOpen(1, 1),
			nearestOpen(GW - 2, 1),
			nearestOpen(1, GH - 2),
			nearestOpen(GW - 2, GH - 2)
		]
		for (var s = 0; s < spots.length; s++) {
			if (dots[spots[s].y][spots[s].x] === 1) dots[spots[s].y][spots[s].x] = 2
		}
	}

	/* ==================================================== entities */
	function entity(cx, cy, speed) {
		return {
			cx: cx,
			cy: cy,
			t: 0,
			dir: { x: 0, y: 0 },
			speed: speed
		}
	}

	function pos(e) {
		return {
			x: (e.cx + e.dir.x * e.t + 0.5) * TILE,
			y: (e.cy + e.dir.y * e.t + 0.5) * TILE
		}
	}

	function canGo(e, d) {
		if (!d.x && !d.y) return false
		return isOpen(e.cx + d.x, e.cy + d.y)
	}

	function buildLevel(newMaze) {
		if (newMaze) {
			carveMaze()
			braid()
			openHouse()
			startCell = nearestOpen(Math.floor(GW / 2), GH - 2)
			scatterDots()
		}
		pac = entity(startCell.x, startCell.y, 108 + level * 3)
		pac.dir = { x: 0, y: 0 }
		pac.want = { x: 0, y: 0 }
		pac.mouth = 0

		ghosts = []
		for (var i = 0; i < GHOSTS.length; i++) {
			var g = entity(
				house.x + (i % 3) - 1,
				house.y + (i < 3 ? 0 : -1),
				92 + level * 4
			)
			g.meta = GHOSTS[i]
			g.state = "wait"
			g.wait = GHOSTS[i].delay
			g.dir = { x: 0, y: -1 }
			ghosts.push(g)
		}
		modeTimer = 7
		modeIndex = 0
		fright = 0
		chain = 0
	}

	function reset() {
		score = 0
		lives = 3
		level = 1
		phase = 0
		buildLevel(true)
		paintHud()
	}

	function paintHud() {
		A.hud("score", score)
		A.hud("best", A.best(ID))
		A.hud("lives", lives)
		A.hud("level", level)
	}

	/* ======================================================== flow */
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
			text: "You reached level " + level + ". Power pellets turn the ghosts blue — that is your chance to strike.",
			button: "Play again",
			hint: "Arrows to move",
			onAction: start
		})
	}

	function levelClear() {
		level++
		score += 250
		A.sfx.power()
		buildLevel(true)
		paintHud()
		mode = "between"
		A.overlay.show({
			kicker: "Maze cleared",
			title: "Level " + level,
			text: "A brand new maze, and the ghosts are quicker.",
			button: "Continue",
			hint: "Space to continue",
			onAction: function () {
				mode = "play"
				A.overlay.hide()
			}
		})
	}

	function caught() {
		lives--
		paintHud()
		A.sfx.hit()
		if (lives <= 0) {
			gameOver()
			return
		}
		buildLevel(false)
		mode = "between"
		A.overlay.show({
			kicker: "Caught",
			title: lives + (lives === 1 ? " life left" : " lives left"),
			text: "The dots you already ate stay eaten.",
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

	/* ======================================================= update */
	function setWant(d) {
		if (mode !== "play") {
			if (mode !== "pause") start()
			return
		}
		pac.want = d
		/* instant reverse feels much better than waiting for the next cell */
		if (d.x === -pac.dir.x && d.y === -pac.dir.y && (pac.dir.x || pac.dir.y)) {
			pac.cx += pac.dir.x
			pac.cy += pac.dir.y
			pac.t = 1 - pac.t
			pac.dir = d
		}
	}

	function eatAt(x, y) {
		var v = dots[y][x]
		if (!v) return
		dots[y][x] = 0
		pellets--
		if (v === 1) {
			score += 10
			A.sfx.tone(720, 0.03, "square", 0.03)
		} else {
			score += 50
			fright = 7
			chain = 0
			A.sfx.power()
			for (var i = 0; i < ghosts.length; i++) {
				if (ghosts[i].state === "hunt") ghosts[i].state = "fright"
			}
		}
		paintHud()
	}

	function stepPac(dt) {
		var moving = pac.dir.x || pac.dir.y
		if (!moving) {
			if (canGo(pac, pac.want)) pac.dir = pac.want
			return
		}
		pac.t += (pac.speed * dt) / TILE
		pac.mouth += dt * 11
		while (pac.t >= 1) {
			pac.t -= 1
			pac.cx += pac.dir.x
			pac.cy += pac.dir.y
			eatAt(pac.cx, pac.cy)
			if (canGo(pac, pac.want)) {
				pac.dir = pac.want
			} else if (!canGo(pac, pac.dir)) {
				pac.dir = { x: 0, y: 0 }
				pac.t = 0
				break
			}
		}
	}

	function ghostTarget(g) {
		if (g.state === "home") return house
		if (g.state === "fright") return null
		if (modeIndex % 2 === 0) return g.meta.corner /* scatter */
		if (g.meta.name === "pinky") {
			return { x: pac.cx + pac.dir.x * 4, y: pac.cy + pac.dir.y * 4 }
		}
		if (g.meta.name === "clyde") {
			var dx = g.cx - pac.cx
			var dy = g.cy - pac.cy
			if (dx * dx + dy * dy < 36) return g.meta.corner /* shy up close */
		}
		return { x: pac.cx, y: pac.cy }
	}

	function chooseGhostDir(g) {
		var options = []
		for (var d = 0; d < DIRS.length; d++) {
			var dir = DIRS[d]
			if (dir.x === -g.dir.x && dir.y === -g.dir.y) continue /* no U-turns */
			if (isOpen(g.cx + dir.x, g.cy + dir.y)) options.push(dir)
		}
		if (!options.length) {
			g.dir = { x: -g.dir.x, y: -g.dir.y }
			return
		}
		var target = ghostTarget(g)
		if (!target) {
			g.dir = A.pick(options)
			return
		}
		var best = options[0]
		var bestD = Infinity
		for (var i = 0; i < options.length; i++) {
			var nx = g.cx + options[i].x
			var ny = g.cy + options[i].y
			var dist =
				(nx - target.x) * (nx - target.x) + (ny - target.y) * (ny - target.y)
			if (dist < bestD) {
				bestD = dist
				best = options[i]
			}
		}
		g.dir = best
	}

	function stepGhost(g, dt) {
		if (g.state === "wait") {
			g.wait -= dt
			if (g.wait <= 0) g.state = "hunt"
			return
		}
		var speed = g.speed
		if (g.state === "fright") speed = g.speed * 0.6
		if (g.state === "home") speed = g.speed * 2

		g.t += (speed * dt) / TILE
		while (g.t >= 1) {
			g.t -= 1
			g.cx += g.dir.x
			g.cy += g.dir.y
			if (g.state === "home" && g.cx === house.x && g.cy === house.y) {
				g.state = fright > 0 ? "fright" : "hunt"
			}
			chooseGhostDir(g)
		}
	}

	function update(dt) {
		phase += dt
		if (mode !== "play") return

		if (fright > 0) {
			fright -= dt
			if (fright <= 0) {
				fright = 0
				chain = 0
				for (var f = 0; f < ghosts.length; f++) {
					if (ghosts[f].state === "fright") ghosts[f].state = "hunt"
				}
			}
		} else {
			modeTimer -= dt
			if (modeTimer <= 0) {
				modeIndex++
				modeTimer = modeIndex % 2 === 0 ? 7 : 20
			}
		}

		stepPac(dt)
		for (var i = 0; i < ghosts.length; i++) stepGhost(ghosts[i], dt)

		/* collisions */
		var pp = pos(pac)
		for (var g = 0; g < ghosts.length; g++) {
			var gh = ghosts[g]
			if (gh.state === "wait" || gh.state === "home") continue
			var gp = pos(gh)
			var dx = gp.x - pp.x
			var dy = gp.y - pp.y
			if (dx * dx + dy * dy > TILE * TILE * 0.44) continue

			if (gh.state === "fright") {
				chain++
				score += 200 * Math.pow(2, Math.min(chain - 1, 3))
				gh.state = "home"
				A.sfx.eat()
				paintHud()
			} else {
				caught()
				return
			}
		}

		if (pellets <= 0) levelClear()
	}

	/* ====================================================== drawing */
	function drawMaze() {
		ctx.fillStyle = "#04060d"
		ctx.fillRect(0, 0, W, H)

		for (var y = 0; y < GH; y++) {
			for (var x = 0; x < GW; x++) {
				if (grid[y][x] !== WALL) continue
				var px = x * TILE
				var py = y * TILE
				ctx.fillStyle = "#101c3a"
				A.roundRect(ctx, px + 1.5, py + 1.5, TILE - 3, TILE - 3, 7)
				ctx.fill()
				ctx.strokeStyle = "rgba(107,150,255,0.3)"
				ctx.lineWidth = 1.4
				ctx.stroke()
			}
		}

		/* ghost house floor marker */
		ctx.strokeStyle = "rgba(255,255,255,0.12)"
		ctx.lineWidth = 1.5
		ctx.strokeRect(
			(house.x - 1) * TILE + 4,
			(house.y - 1) * TILE + 4,
			TILE * 3 - 8,
			TILE * 3 - 8
		)
	}

	function drawDots() {
		for (var y = 0; y < GH; y++) {
			for (var x = 0; x < GW; x++) {
				var v = dots[y][x]
				if (!v) continue
				var cx = (x + 0.5) * TILE
				var cy = (y + 0.5) * TILE
				if (v === 1) {
					ctx.fillStyle = "#f0e2b8"
					ctx.beginPath()
					ctx.arc(cx, cy, 2.6, 0, 6.3)
					ctx.fill()
				} else {
					var r = 6 + Math.sin(phase * 6) * 1.4
					ctx.save()
					ctx.shadowColor = accent
					ctx.shadowBlur = 14
					ctx.fillStyle = accent
					ctx.beginPath()
					ctx.arc(cx, cy, r, 0, 6.3)
					ctx.fill()
					ctx.restore()
				}
			}
		}
	}

	function drawPac() {
		var p = pos(pac)
		var moving = pac.dir.x || pac.dir.y
		var open = moving ? Math.abs(Math.sin(pac.mouth)) * 0.34 + 0.06 : 0.24
		var ang = 0
		if (pac.dir.x === -1) ang = Math.PI
		else if (pac.dir.y === 1) ang = Math.PI / 2
		else if (pac.dir.y === -1) ang = -Math.PI / 2

		ctx.save()
		ctx.translate(p.x, p.y)
		ctx.rotate(ang)
		ctx.fillStyle = accent
		ctx.beginPath()
		ctx.moveTo(0, 0)
		ctx.arc(0, 0, TILE * 0.42, open * Math.PI, (2 - open) * Math.PI)
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	function drawGhost(g) {
		var p = pos(g)
		var r = TILE * 0.4
		var blink = fright > 0 && fright < 2 && Math.sin(phase * 18) > 0
		var body =
			g.state === "home"
				? "rgba(140,160,200,0.35)"
				: g.state === "fright"
					? blink
						? "#ffffff"
						: "#4a6bff"
					: g.meta.color

		ctx.fillStyle = body
		ctx.beginPath()
		ctx.arc(p.x, p.y - 1, r, Math.PI, 0)
		ctx.lineTo(p.x + r, p.y + r * 0.85)
		var waves = 4
		for (var i = 0; i < waves; i++) {
			var w = (r * 2) / waves
			var x0 = p.x + r - i * w
			ctx.quadraticCurveTo(
				x0 - w * 0.25,
				p.y + r * (i % 2 === 0 ? 0.45 : 1.15),
				x0 - w,
				p.y + r * 0.85
			)
		}
		ctx.closePath()
		ctx.fill()

		/* eyes */
		var ex = g.dir.x * 2.6
		var ey = g.dir.y * 2.6
		ctx.fillStyle = "#ffffff"
		ctx.beginPath()
		ctx.arc(p.x - 4 + ex, p.y - 3 + ey, 3.6, 0, 6.3)
		ctx.arc(p.x + 4 + ex, p.y - 3 + ey, 3.6, 0, 6.3)
		ctx.fill()
		ctx.fillStyle = g.state === "fright" ? "#1a2340" : "#12203c"
		ctx.beginPath()
		ctx.arc(p.x - 4 + ex * 1.6, p.y - 3 + ey * 1.6, 1.8, 0, 6.3)
		ctx.arc(p.x + 4 + ex * 1.6, p.y - 3 + ey * 1.6, 1.8, 0, 6.3)
		ctx.fill()
	}

	function render() {
		drawMaze()
		drawDots()
		for (var i = 0; i < ghosts.length; i++) drawGhost(ghosts[i])
		drawPac()

		if (fright > 0) {
			ctx.fillStyle = "rgba(74,107,255,0.9)"
			ctx.fillRect(0, H - 4, W * (fright / 7), 4)
		}
	}

	/* ====================================================== wiring */
	A.input.onKey(function (code) {
		if (code === "ArrowUp" || code === "KeyW") setWant({ x: 0, y: -1 })
		else if (code === "ArrowDown" || code === "KeyS") setWant({ x: 0, y: 1 })
		else if (code === "ArrowLeft" || code === "KeyA") setWant({ x: -1, y: 0 })
		else if (code === "ArrowRight" || code === "KeyD") setWant({ x: 1, y: 0 })
		else if (code === "KeyP") togglePause()
		else if (code === "KeyR") start()
		else if (code === "Space" && mode !== "play") start()
	})
	function byName(d) {
		if (d === "up") setWant({ x: 0, y: -1 })
		if (d === "down") setWant({ x: 0, y: 1 })
		if (d === "left") setWant({ x: -1, y: 0 })
		if (d === "right") setWant({ x: 1, y: 0 })
	}
	A.onDpad(byName)
	A.onSwipe(canvas, byName, function () {
		if (mode !== "play") start()
	})
	A.bind("restart", start)
	A.bind("pause", togglePause)

	reset()
	mode = "ready"
	A.overlay.show({
		kicker: "Maze Muncher",
		title: "Eat every dot",
		text: "Arrows or WASD to move. Four ghosts hunt you; the big glowing pellets make them edible for seven seconds.",
		button: "Start game",
		hint: "Space to start",
		onAction: start
	})

	A.loop(function (dt) {
		update(dt)
		render()
	})
})()
