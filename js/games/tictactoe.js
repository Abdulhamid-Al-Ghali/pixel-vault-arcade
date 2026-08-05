/* Tic-Tac-Toe vs AI — three difficulties, minimax on hard (unbeatable). */
(function () {
	"use strict"

	var A = window.Arcade
	var ID = "tictactoe"
	var HUMAN = "X"
	var AI = "O"
	var LINES = [
		[0, 1, 2],
		[3, 4, 5],
		[6, 7, 8],
		[0, 3, 6],
		[1, 4, 7],
		[2, 5, 8],
		[0, 4, 8],
		[2, 4, 6]
	]

	var boardEl = document.querySelector("[data-ttt-board]")
	var statusEl = document.querySelector("[data-ttt-status]")
	var levelEls = document.querySelectorAll("[data-ttt-level]")

	var board, cells, busy, level, tally

	function loadTally() {
		var t = A.store.get("ttt:tally", null)
		if (!t || typeof t.w !== "number") t = { w: 0, l: 0, d: 0, streak: 0 }
		return t
	}

	function paintHud() {
		A.hud("score", tally.w)
		A.hud("best", A.best(ID))
		A.hud("losses", tally.l)
		A.hud("draws", tally.d)
		A.hud("streak", tally.streak)
	}

	function winnerOf(b) {
		for (var i = 0; i < LINES.length; i++) {
			var l = LINES[i]
			if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) {
				return { mark: b[l[0]], line: l }
			}
		}
		for (var j = 0; j < 9; j++) {
			if (!b[j]) return null
		}
		return { mark: "draw", line: null }
	}

	/* ---------------------------------------------------- minimax AI */
	function minimax(b, turn, depth, alpha, beta) {
		var end = winnerOf(b)
		if (end) {
			if (end.mark === AI) return 10 - depth
			if (end.mark === HUMAN) return depth - 10
			return 0
		}
		var i
		if (turn === AI) {
			var best = -Infinity
			for (i = 0; i < 9; i++) {
				if (b[i]) continue
				b[i] = AI
				best = Math.max(best, minimax(b, HUMAN, depth + 1, alpha, beta))
				b[i] = ""
				alpha = Math.max(alpha, best)
				if (beta <= alpha) break
			}
			return best
		}
		var worst = Infinity
		for (i = 0; i < 9; i++) {
			if (b[i]) continue
			b[i] = HUMAN
			worst = Math.min(worst, minimax(b, AI, depth + 1, alpha, beta))
			b[i] = ""
			beta = Math.min(beta, worst)
			if (beta <= alpha) break
		}
		return worst
	}

	function bestMove(b) {
		var best = -Infinity
		var pickList = []
		for (var i = 0; i < 9; i++) {
			if (b[i]) continue
			b[i] = AI
			var sc = minimax(b, HUMAN, 0, -Infinity, Infinity)
			b[i] = ""
			if (sc > best) {
				best = sc
				pickList = [i]
			} else if (sc === best) {
				pickList.push(i)
			}
		}
		return A.pick(pickList)
	}

	function openCells(b) {
		var out = []
		for (var i = 0; i < 9; i++) {
			if (!b[i]) out.push(i)
		}
		return out
	}

	/* one-move lookahead: win if possible, else block */
	function tacticalMove(b) {
		var i
		for (i = 0; i < 9; i++) {
			if (b[i]) continue
			b[i] = AI
			var w = winnerOf(b)
			b[i] = ""
			if (w && w.mark === AI) return i
		}
		for (i = 0; i < 9; i++) {
			if (b[i]) continue
			b[i] = HUMAN
			var h = winnerOf(b)
			b[i] = ""
			if (h && h.mark === HUMAN) return i
		}
		return -1
	}

	function aiMove() {
		var open = openCells(board)
		if (!open.length) return -1
		if (level === "easy") {
			if (Math.random() < 0.68) return A.pick(open)
			var t = tacticalMove(board)
			return t >= 0 ? t : A.pick(open)
		}
		if (level === "medium") {
			var tac = tacticalMove(board)
			if (tac >= 0) return tac
			if (Math.random() < 0.35) return A.pick(open)
			if (!board[4]) return 4
			return bestMove(board)
		}
		return bestMove(board)
	}

	/* ------------------------------------------------------- rendering */
	function render() {
		for (var i = 0; i < 9; i++) {
			cells[i].textContent = board[i] || ""
			cells[i].setAttribute("data-mark", board[i] || "")
			cells[i].disabled = !!board[i] || busy
			cells[i].classList.remove("is-win")
			cells[i].setAttribute(
				"aria-label",
				"Square " + (i + 1) + (board[i] ? ": " + board[i] : ": empty")
			)
		}
	}

	function say(text) {
		if (statusEl) statusEl.textContent = text
	}

	function finish(result) {
		busy = true
		if (result.line) {
			for (var i = 0; i < result.line.length; i++) {
				cells[result.line[i]].classList.add("is-win")
			}
		}
		for (var c = 0; c < 9; c++) cells[c].disabled = true

		var title
		var text
		if (result.mark === HUMAN) {
			tally.w++
			tally.streak++
			A.saveBest(ID, tally.streak)
			A.sfx.power()
			title = "You win"
			text = "Win streak: " + tally.streak + ". Try a harder setting."
		} else if (result.mark === AI) {
			tally.l++
			tally.streak = 0
			A.sfx.over()
			title = "The AI wins"
			text = "Take the centre or a corner on your first move."
		} else {
			tally.d++
			A.sfx.blip()
			title = "Draw"
			text = "A perfect game between two perfect players is always a draw."
		}
		A.store.set("ttt:tally", tally)
		paintHud()
		say(title)
		A.overlay.show({
			kicker: level.charAt(0).toUpperCase() + level.slice(1) + " mode",
			title: title,
			text: text,
			button: "Play again",
			hint: "Press R for a new round",
			onAction: newRound
		})
	}

	function afterMove() {
		var end = winnerOf(board)
		if (end) {
			render()
			finish(end)
			return true
		}
		return false
	}

	function play(i) {
		if (busy || board[i]) return
		board[i] = HUMAN
		A.sfx.tone(560, 0.06, "square", 0.045)
		render()
		if (afterMove()) return

		busy = true
		render()
		say("AI is thinking\u2026")
		window.setTimeout(function () {
			var mv = aiMove()
			if (mv >= 0) {
				board[mv] = AI
				A.sfx.tone(340, 0.07, "square", 0.045)
			}
			busy = false
			render()
			if (!afterMove()) say("Your turn \u2014 you are X")
		}, 320)
	}

	function newRound() {
		board = ["", "", "", "", "", "", "", "", ""]
		busy = false
		A.overlay.hide()
		render()
		say("Your turn \u2014 you are X")
	}

	function setLevel(next) {
		level = next
		A.store.set("ttt:level", level)
		for (var i = 0; i < levelEls.length; i++) {
			var val = levelEls[i].getAttribute("data-ttt-level")
			levelEls[i].setAttribute("aria-pressed", val === level ? "true" : "false")
		}
		A.hud("level", level.charAt(0).toUpperCase() + level.slice(1))
		newRound()
	}

	/* --------------------------------------------------------- wiring */
	cells = []
	if (boardEl) {
		for (var i = 0; i < 9; i++) {
			var btn = document.createElement("button")
			btn.type = "button"
			btn.className = "ttt__cell"
			btn.setAttribute("data-cell", String(i))
			;(function (idx) {
				btn.addEventListener("click", function () {
					play(idx)
				})
			})(i)
			boardEl.appendChild(btn)
			cells.push(btn)
		}
	}

	for (var k = 0; k < levelEls.length; k++) {
		;(function (el) {
			el.addEventListener("click", function () {
				setLevel(el.getAttribute("data-ttt-level"))
			})
		})(levelEls[k])
	}

	A.input.onKey(function (code) {
		if (code === "KeyR") newRound()
		var n = /^Digit([1-9])$/.exec(code)
		if (n) play(parseInt(n[1], 10) - 1)
	})
	A.bind("restart", newRound)

	tally = loadTally()
	paintHud()
	var saved = A.store.get("ttt:level", "medium")
	if (saved !== "easy" && saved !== "medium" && saved !== "hard") saved = "medium"
	setLevel(saved)
	A.overlay.show({
		kicker: "Tic-Tac-Toe",
		title: "Can you beat the machine?",
		text: "You are X and move first. On Hard the AI plays a perfect minimax game — the best you can get is a draw.",
		button: "Start playing",
		hint: "Keys 1-9 also work",
		onAction: newRound
	})
})()
