/* Neon Snake — grid snake with speed ramp and safe turn buffering. */
(function () {
	"use strict"

	var A = window.Arcade
	var ID = "snake"
	var COLS = 24
	var ROWS = 24
	var CELL = 30

	var canvas = document.querySelector("[data-canvas]")
	var stage = A.stage(canvas, COLS * CELL, ROWS * CELL)
	var ctx = stage.ctx
	var accent = A.accent("#34e5a0")

	var snake, dir, queue, food, score, step, timer, grow, phase, mode

	function reset() {
		snake = [
			{ x: 9, y: 12 },
			{ x: 8, y: 12 },
			{ x: 7, y: 12 }
		]
		dir = { x: 1, y: 0 }
		queue = []
		score = 0
		step = 0.14
		timer = 0
		grow = 0
		phase = 0
		placeFood()
		paint()
	}

	function paint() {
		A.hud("score", score)
		A.hud("best", A.best(ID))
		A.hud("length", snake.length)
	}

	function occupied(x, y) {
		for (var i = 0; i < snake.length; i++) {
			if (snake[i].x === x && snake[i].y === y) return true
		}
		return false
	}

	function placeFood() {
		var open = []
		for (var y = 0; y < ROWS; y++) {
			for (var x = 0; x < COLS; x++) {
				if (!occupied(x, y)) open.push({ x: x, y: y })
			}
		}
		food = open.length ? A.pick(open) : null
	}

	function turn(nx, ny) {
		var last = queue.length ? queue[queue.length - 1] : dir
		if (last.x === -nx && last.y === -ny) return /* no instant reversal */
		if (last.x === nx && last.y === ny) return
		if (queue.length < 2) queue.push({ x: nx, y: ny })
	}

	function advance() {
		if (queue.length) dir = queue.shift()

		var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y }

		if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
			return gameOver("You hit the wall.")
		}
		/* the tail tip moves away this tick, so it is not a real collision */
		var limit = grow > 0 ? snake.length : snake.length - 1
		for (var i = 0; i < limit; i++) {
			if (snake[i].x === head.x && snake[i].y === head.y) {
				return gameOver("You bit your own tail.")
			}
		}

		snake.unshift(head)
		if (grow > 0) grow--
		else snake.pop()

		if (food && head.x === food.x && head.y === food.y) {
			score += 10
			grow += 2
			step = Math.max(0.06, step - 0.0032)
			A.sfx.eat()
			placeFood()
			paint()
		}
	}

	function gameOver(why) {
		mode = "over"
		var record = A.saveBest(ID, score)
		paint()
		A.sfx.over()
		A.overlay.show({
			kicker: record ? "New personal best" : "Game over",
			title: score + " points",
			text: why + " Length reached " + snake.length + ".",
			button: "Play again",
			hint: "Press R to restart",
			onAction: start
		})
	}

	function start() {
		reset()
		mode = "play"
		A.overlay.hide()
	}

	function togglePause() {
		if (mode === "play") {
			mode = "pause"
			A.overlay.show({
				kicker: "Paused",
				title: "Take a breath",
				text: "Score is safe at " + score + " points.",
				button: "Resume",
				hint: "Press P to resume",
				onAction: togglePause
			})
		} else if (mode === "pause") {
			mode = "play"
			A.overlay.hide()
		}
	}

	/* ------------------------------------------------------- drawing */
	function drawBoard() {
		ctx.fillStyle = "#05080f"
		ctx.fillRect(0, 0, stage.W, stage.H)
		ctx.strokeStyle = "rgba(255,255,255,0.032)"
		ctx.lineWidth = 1
		for (var i = 1; i < COLS; i++) {
			ctx.beginPath()
			ctx.moveTo(i * CELL, 0)
			ctx.lineTo(i * CELL, stage.H)
			ctx.stroke()
		}
		for (var j = 1; j < ROWS; j++) {
			ctx.beginPath()
			ctx.moveTo(0, j * CELL)
			ctx.lineTo(stage.W, j * CELL)
			ctx.stroke()
		}
	}

	function drawFood() {
		if (!food) return
		var cx = food.x * CELL + CELL / 2
		var cy = food.y * CELL + CELL / 2
		var r = CELL * 0.3 + Math.sin(phase * 5) * 1.8
		ctx.save()
		ctx.shadowColor = accent
		ctx.shadowBlur = 22
		ctx.fillStyle = accent
		ctx.beginPath()
		ctx.arc(cx, cy, r, 0, Math.PI * 2)
		ctx.fill()
		ctx.restore()
		ctx.fillStyle = "rgba(255,255,255,0.85)"
		ctx.beginPath()
		ctx.arc(cx - r * 0.3, cy - r * 0.35, r * 0.24, 0, Math.PI * 2)
		ctx.fill()
	}

	function drawSnake() {
		for (var i = snake.length - 1; i >= 0; i--) {
			var seg = snake[i]
			var t = 1 - i / (snake.length + 4)
			var pad = i === 0 ? 2 : 3.4
			ctx.globalAlpha = 0.42 + t * 0.58
			ctx.fillStyle = i === 0 ? "#ffffff" : accent
			A.roundRect(
				ctx,
				seg.x * CELL + pad,
				seg.y * CELL + pad,
				CELL - pad * 2,
				CELL - pad * 2,
				i === 0 ? 9 : 7
			)
			ctx.fill()
		}
		ctx.globalAlpha = 1

		/* eyes */
		var h = snake[0]
		var ex = h.x * CELL + CELL / 2 + dir.x * 5
		var ey = h.y * CELL + CELL / 2 + dir.y * 5
		var off = 4.5
		ctx.fillStyle = "#06101c"
		ctx.beginPath()
		ctx.arc(ex + (dir.x ? 0 : -off), ey + (dir.x ? -off : 0), 2.6, 0, 6.3)
		ctx.arc(ex + (dir.x ? 0 : off), ey + (dir.x ? off : 0), 2.6, 0, 6.3)
		ctx.fill()
	}

	function render() {
		drawBoard()
		drawFood()
		drawSnake()
	}

	/* --------------------------------------------------------- wiring */
	A.input.onKey(function (code) {
		if (code === "ArrowUp" || code === "KeyW") turn(0, -1)
		else if (code === "ArrowDown" || code === "KeyS") turn(0, 1)
		else if (code === "ArrowLeft" || code === "KeyA") turn(-1, 0)
		else if (code === "ArrowRight" || code === "KeyD") turn(1, 0)
		else if (code === "KeyP") togglePause()
		else if (code === "KeyR") start()
		else if (code === "Space" && mode !== "play") start()
	})

	function dirName(name) {
		if (name === "up") turn(0, -1)
		if (name === "down") turn(0, 1)
		if (name === "left") turn(-1, 0)
		if (name === "right") turn(1, 0)
	}
	A.onDpad(dirName)
	A.onSwipe(canvas, dirName, function () {
		if (mode !== "play") start()
	})
	A.bind("restart", start)
	A.bind("pause", togglePause)

	reset()
	mode = "ready"
	A.overlay.show({
		kicker: "Neon Snake",
		title: "Eat, grow, don't crash",
		text: "Arrow keys or WASD to steer. Every orb makes you longer and a little faster.",
		button: "Start game",
		hint: "Space to start",
		onAction: start
	})

	A.loop(function (dt) {
		phase += dt
		if (mode === "play") {
			timer += dt
			while (timer >= step && mode === "play") {
				timer -= step
				advance()
			}
		}
		render()
	})
})()
