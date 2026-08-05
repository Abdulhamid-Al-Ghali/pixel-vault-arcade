/* =============================================================
   PIXEL VAULT ARCADE — site shell
   Fills branding placeholders from js/site-config.js, wires the
   sound toggle, the "surprise me" button and the service worker.
   ============================================================= */

(function (global) {
	"use strict"

	var S = global.SITE || {}
	var now = new Date().getFullYear()
	var first = S.firstYear || now
	var yearLabel = first < now ? first + "\u2013" + now : String(first)

	var values = {
		siteName: S.siteName,
		shortName: S.shortName,
		tagline: S.tagline,
		owner: S.owner,
		handle: S.handle,
		email: S.email,
		location: S.location,
		license: S.license,
		licenseNote: S.licenseNote,
		version: S.version,
		year: yearLabel
	}

	/* ---- text placeholders: <span data-site="owner">Fallback</span> ---- */
	var nodes = document.querySelectorAll("[data-site]")
	for (var i = 0; i < nodes.length; i++) {
		var key = nodes[i].getAttribute("data-site")
		if (values[key]) nodes[i].textContent = values[key]
	}

	/* ---- link placeholders: <a data-site-href="github"> ---- */
	var links = document.querySelectorAll("[data-site-href]")
	for (var j = 0; j < links.length; j++) {
		var what = links[j].getAttribute("data-site-href")
		if (what === "github" && S.github) links[j].href = S.github
		if (what === "profile" && S.profile) links[j].href = S.profile
		if (what === "email" && S.email) links[j].href = "mailto:" + S.email
	}

	/* ---- sound toggle ---- */
	function paintMute() {
		var off = global.Arcade ? global.Arcade.sfx.isMuted() : false
		var btns = document.querySelectorAll('[data-action="mute"]')
		for (var k = 0; k < btns.length; k++) {
			btns[k].setAttribute("aria-pressed", off ? "true" : "false")
			btns[k].title = off ? "Sound off" : "Sound on"
			var icon = btns[k].querySelector("[data-mute-icon]")
			if (icon) icon.textContent = off ? "\uD83D\uDD07" : "\uD83D\uDD0A"
			var label = btns[k].querySelector("[data-mute-label]")
			if (label) label.textContent = off ? "Sound off" : "Sound on"
		}
	}

	var muteBtns = document.querySelectorAll('[data-action="mute"]')
	for (var m = 0; m < muteBtns.length; m++) {
		muteBtns[m].addEventListener("click", function () {
			if (!global.Arcade) return
			global.Arcade.sfx.setMuted(!global.Arcade.sfx.isMuted())
			paintMute()
			if (!global.Arcade.sfx.isMuted()) global.Arcade.sfx.blip()
		})
	}
	paintMute()

	/* ---- "surprise me" : jump to a random game ---- */
	var randomBtns = document.querySelectorAll("[data-random-game]")
	for (var r = 0; r < randomBtns.length; r++) {
		randomBtns[r].addEventListener("click", function (e) {
			var cards = document.querySelectorAll("[data-game-link]")
			if (!cards.length) return
			e.preventDefault()
			var pick = cards[Math.floor(Math.random() * cards.length)]
			global.location.href = pick.getAttribute("href")
		})
	}

	/* ---- offline support (only meaningful over http/https) ---- */
	if (
		"serviceWorker" in global.navigator &&
		(global.location.protocol === "https:" ||
			global.location.hostname === "localhost" ||
			global.location.hostname === "127.0.0.1")
	) {
		var base = document.body.getAttribute("data-root") || "./"
		global.addEventListener("load", function () {
			global.navigator.serviceWorker
				.register(base + "service-worker.js", { scope: base })
				["catch"](function () {
					/* offline caching unavailable — the site still works */
				})
		})
	}
})(window)
