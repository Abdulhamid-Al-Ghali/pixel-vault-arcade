/* =============================================================
   PIXEL VAULT ARCADE — offline cache
   Bump CACHE when you change any file so visitors get the update.
   ============================================================= */

var CACHE = "pixel-vault-v1.0.0"

var ASSETS = [
	"./",
	"./index.html",
	"./404.html",
	"./manifest.webmanifest",
	"./css/base.css",
	"./css/home.css",
	"./css/game.css",
	"./js/site-config.js",
	"./js/core/engine.js",
	"./js/core/shell.js",
	"./js/games/snake.js",
	"./js/games/dino.js",
	"./js/games/balloon.js",
	"./js/games/pacman.js",
	"./js/games/breakout.js",
	"./js/games/flappy.js",
	"./js/games/frogger.js",
	"./js/games/tictactoe.js",
	"./js/games/g2048.js",
	"./games/snake.html",
	"./games/dino.html",
	"./games/balloon.html",
	"./games/pacman.html",
	"./games/breakout.html",
	"./games/flappy.html",
	"./games/frogger.html",
	"./games/tic-tac-toe.html",
	"./games/2048.html",
	"./assets/icons/favicon.svg",
	"./assets/icons/icon-192.png",
	"./assets/icons/icon-512.png"
]

/* Pre-cache everything on install. One file failing must not kill the
   whole install, so each request is added individually. */
self.addEventListener("install", function (event) {
	event.waitUntil(
		caches.open(CACHE).then(function (cache) {
			return Promise.all(
				ASSETS.map(function (url) {
					return cache.add(new Request(url, { cache: "reload" }))["catch"](
						function () {
							/* ignore a missing optional file */
						}
					)
				})
			).then(function () {
				return self.skipWaiting()
			})
		})
	)
})

/* Drop caches from previous versions. */
self.addEventListener("activate", function (event) {
	event.waitUntil(
		caches
			.keys()
			.then(function (keys) {
				return Promise.all(
					keys.map(function (key) {
						return key === CACHE ? null : caches["delete"](key)
					})
				)
			})
			.then(function () {
				return self.clients.claim()
			})
	)
})

/* Cache first: instant loads and full offline play. Successful network
   responses are written back so the next visit gets the newer file. */
self.addEventListener("fetch", function (event) {
	var req = event.request
	if (req.method !== "GET") return
	if (new URL(req.url).origin !== self.location.origin) return

	event.respondWith(
		caches.match(req).then(function (cached) {
			var network = fetch(req)
				.then(function (res) {
					if (res && res.status === 200 && res.type === "basic") {
						var copy = res.clone()
						caches.open(CACHE).then(function (cache) {
							cache.put(req, copy)
						})
					}
					return res
				})
				["catch"](function () {
					return cached || caches.match("./404.html")
				})
			return cached || network
		})
	)
})
