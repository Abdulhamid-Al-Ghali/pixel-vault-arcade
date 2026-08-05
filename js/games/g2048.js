/* 2048 — slide and merge tiles to reach 2048 (and beyond). */
(function () {
	"use strict"

	var A = window.Arcade
	var ID = "g2048"
	var N = 4
	var COLORS = {
		2: "#dfe7f5",
		4: "#c9d6ee",
		8: "#7ae0d0",
		16: "#6bc4ff",
		32: "#8f9bff",
		64: "#c58cff",
		128: "#ffd45c",
		256: "#ffb37a",
		512: "#ff8a5c",
		1024: "#ff6b7a",
		2048: "#4ee08a"
	}

	var boardEl = document.querySelector("[data-g2048-board]")
	var grid, score, tiles, uid, won, dead, prev

	function idx(r, c) {
		return r * N + c
	}

	function reset() {
		grid = []
		for (var i = 0; i < N * N; i++) grid.push(null)
		score = 0
		uid = 1
		won = false
		dead = false
		prev = null
		tiles = {}
		if (boardEl) {
			boardEl.innerHTML = ""
			buildCells()
		}
		addTile()
		addTile()
		draw()
		paintHud()
	}

	function buildCells() {
		for (var r = 0; r < N; r++) {
			for (var c = 0; c < N; c++) {
				var cell = document.createElement("div")
				cell.className = "g2048__cell"
				place(cell, r, c)
				boardEl.appendChild(cell)
			}
		}
	}

	/* percentage layout keeps everything responsive without JS resize */
	function place(el, r, c) {
		var gap = 2.6
		var size = (100 - gap * (N + 1)) / N
		el.style.width = size + "%"
		el.style.height = size + "%"
		el.style.left = gap + c * (size + gap) + "%"
		el.style.top = gap + r * (size + gap) + "%"
	}

	function paintHud() {
		A.hud("score", score)
		A.hud("best", A.best(ID))
		var top = 0
		for (var i = 0; i < grid.length; i++) {
			if (grid[i] && grid[i].v > top) top = grid[i].v
		}
		A.hud("tile", top)
	}

	function emptyCells() {
		var out = []
		for (var i = 0; i < grid.length; i++) {
			if (!grid[i]) out.push(i)
		}
		return out
	}

	function addTile() {
		var open = emptyCells()
		if (!open.length) return
		var at = A.pick(open)
		grid[at] = {
			id: "t" + uid++,
			v: Math.random() < 0.9 ? 2 : 4,
			fresh: true
		}
	}

	function draw() {
		if (!boardEl) return
		var seen = {}
		for (var r = 0; r < N; r++) {
			for (var c = 0; c < N; c++) {
				var t = grid[idx(r, c)]
				if (!t) continue
				seen[t.id] = true
				var el = tiles[t.id]
				if (!el) {
					el = document.createElement("div")
					el.className = "g2048__tile" + (t.fresh ? " is-new" : "")
					boardEl.appendChild(el)
					tiles[t.id] = el
				}
				place(el, r, c)
				el.textContent = t.v
				el.style.background = COLORS[t.v] || "#4ee08a"
				el.style.color = t.v > 64 ? "#1a1204" : "#05121a"
				el.style.fontSize =
					(t.v >= 1024 ? "1.35rem" : t.v >= 128 ? "1.6rem" : "1.9rem")
				t.fresh = false
			}
		}
		for (var id in tiles) {
			if (!seen[id]) {
				if (tiles[id].parentNode) tiles[id].parentNode.removeChild(tiles[id])
				delete tiles[id]
			}
		}
	}

	function snapshot() {
		var copy = []
		for (var i = 0; i < grid.length; i++) {
			copy.push(grid[i] ? { id: grid[i].id, v: grid[i].v } : null)
		}
		return { grid: copy, score: score }
	}

	function undo() {
		if (!prev) return
		grid = prev.grid
		score = prev.score
		prev = null
		dead = false
		A.overlay.hide()
		draw()
		paintHud()
		A.sfx.blip()
	}

	/* Collapse one line (array of tiles or nulls) toward index 0. */
	function collapse(line) {
		var packed = []
		var i
		for (i = 0; i < line.length; i++) {
			if (line[i]) packed.push(line[i])
		}
		var out = []
		var gained = 0
		for (i = 0; i < packed.length; i++) {
			if (i + 1 < packed.length && packed[i].v === packed[i + 1].v) {
				var merged = { id: packed[i].id, v: packed[i].v * 2, fresh: false }
				gained += merged.v
				if (merged.v === 2048) won = true
				out.push(merged)
				i++
			} else {
				out.push(packed[i])
			}
		}
		while (out.length < line.length) out.push(null)
		return { line: out, gained: gained }
	}

	function sameLine(a, b) {
		for (var i = 0; i < a.length; i++) {
			var x = a[i]
			var y = b[i]
			if (!x && !y) continue
			if (!x || !y) return false
			if (x.id !== y.id || x.v !== y.v) return false
		}
		return true
	}

	function move(dir) {
		if (dead) return
		var before = snapshot()
		var moved = false
		var gainedTotal = 0
		var i, j

		for (i = 0; i < N; i++) {
			var line = []
			for (j = 0; j < N; j++) {
				if (dir === "left") line.push(grid[idx(i, j)])
				else if (dir === "right") line.push(grid[idx(i, N - 1 - j)])
				else if (dir === "up") line.push(grid[idx(j, i)])
				else line.push(grid[idx(N - 1 - j, i)])
			}
			var res = collapse(line)
			gainedTotal += res.gained
			if (!sameLine(line, res.line)) moved = true
			for (j = 0; j < N; j++) {
				if (dir === "left") grid[idx(i, j)] = res.line[j]
				else if (dir === "right") grid[idx(i, N - 1 - j)] = res.line[j]
				else if (dir === "up") grid[idx(j, i)] = res.line[j]
				else grid[idx(N - 1 - j, i)] = res.line[j]
			}
		}

		if (!moved) return
		prev = before
		score += gainedTotal
		A.saveBest(ID, score)
		if (gainedTotal > 0) A.sfx.eat()
		else A.sfx.tone(300, 0.04, "square", 0.03)
		addTile()
		draw()
		paintHud()

		if (won) {
			won = false
			A.sfx.power()
			A.overlay.show({
				kicker: "2048 reached",
				title: "You did it",
				text: "Score " + score + ". Keep going for 4096.",
				button: "Keep playing",
				hint: "Nothing stops here",
				onAction: function () {
					A.overlay.hide()
				}
			})
			return
		}
		if (!canMove()) {
			dead = true
			A.sfx.over()
			A.overlay.show({
				kicker: "No moves left",
				title: score + " points",
				text: "Best tile reached: " + topTile() + ".",
				button: "New game",
				hint: "Press U to undo the last move",
				onAction: function () {
					reset()
					A.overlay.hide()
				}
			})
		}
	}

	function topTile() {
		var top = 0
		for (var i = 0; i < grid.length; i++) {
			if (grid[i] && grid[i].v > top) top = grid[i].v
		}
		return top
	}

	function canMove() {
		if (emptyCells().length) return true
		for (var r = 0; r < N; r++) {
			for (var c = 0; c < N; c++) {
				var v = grid[idx(r, c)].v
				if (c + 1 < N && grid[idx(r, c + 1)].v === v) return true
				if (r + 1 < N && grid[idx(r + 1, c)].v === v) return true
			}
		}
		return false
	}

	/* --------------------------------------------------------- wiring */
	A.input.onKey(function (code) {
		if (code === "ArrowLeft" || code === "KeyA") move("left")
		else if (code === "ArrowRight" || code === "KeyD") move("right")
		else if (code === "ArrowUp" || code === "KeyW") move("up")
		else if (code === "ArrowDown" || code === "KeyS") move("down")
		else if (code === "KeyU") undo()
		else if (code === "KeyR") reset()
	})
	A.onDpad(function (d) {
		move(d)
	})
	A.onSwipe(boardEl, function (d) {
		move(d)
	})
	A.bind("restart", function () {
		reset()
		A.overlay.hide()
	})
	A.bind("undo", undo)

	reset()
	A.overlay.show({
		kicker: "2048",
		title: "Merge your way up",
		text: "Arrows, WASD or swipe to slide every tile. Two equal tiles merge into one. Reach 2048.",
		button: "Start game",
		hint: "U undoes one move",
		onAction: function () {
			A.overlay.hide()
		}
	})
})()
