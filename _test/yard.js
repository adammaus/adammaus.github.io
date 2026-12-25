/*
 * A quick check of the bird yard (/wi-birds/): does everybody still show up,
 * behave and go home?
 *
 * Opens the built page once for each season, calls in every critter and plays
 * every scene that belongs there, with the clock sped up. It fails when
 *   - a script or picture doesn't load, or a script stops with an error
 *   - a critter never leaves, or gets lost outside the yard
 *   - a scene never ends
 *   - there is no bird on screen for much longer than ten seconds
 * It says nothing about looks; those still need a pair of eyes.
 *
 * README.md says how to run it.
 */
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');

const SITE = path.resolve(process.argv[2] || '_site');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' };
// a day in each season, picked for what's on in the yard then
const DAYS = {
	winter: '2026-12-24', // birdhouse lights, Santa hats, the sleigh
	spring: '2026-05-10',
	summer: '2026-08-20', // cicada husk
	fall: '2026-10-10' // jack-o'-lantern, monarchs passing through
};

const ROUNDS = 60; // of 5 seconds each, sped up; about 25 do

// The built site, on a port of its own.
function serve() {
	const server = http.createServer(function (req, res) {
		let file = path.join(SITE, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
		if (file.endsWith(path.sep)) file += 'index.html';
		fs.readFile(file, function (err, data) {
			res.writeHead(err ? 404 : 200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
			res.end(err ? '' : data);
		});
	});
	return new Promise(function (resolve) {
		server.listen(0, '127.0.0.1', function () { resolve(server); });
	});
}

// Runs in the page: calls everybody in, one after the other, and keeps an eye
// on them. Times are in seconds of the yard's own clock.
function watchTheYard(season) {
	const CALL_EVERY = 5, COMPANY = 9, STAYS_AT_MOST = 600, LOST_AFTER = 20, SCENE_AT_MOST = 150, ALONE_AT_MOST = 12;
	const engine = WIBirds.engine, api = WIBirds.api, yard = WIBirds.yard;
	const troubles = {}, born = new Map(), lost = new Map(), playing = new Map();
	let clock = 0, nextCall = 0, lastCall = 0, alone = 0;

	engine.setView(season, 'day');
	const here = function (when) { return !when || !when.seasons || when.seasons.includes(season); };
	// scenes first: a hawk in one of them would shoo off a critter that's stuck
	const waiting = engine.events.filter(function (ev) { return here(ev.when); })
		.concat(Object.values(engine.species).filter(function (def) { return here(def.when) && !def.residents; }));
	const called = waiting.length;

	engine.events.forEach(function (ev) {
		const start = ev.start, update = ev.update;
		ev.start = function () {
			playing.set(ev.name, clock);
			return start.apply(this, arguments);
		};
		ev.update = function () {
			const over = update.apply(this, arguments);
			if (over) playing.delete(ev.name);
			return over;
		};
	});

	function callNext() {
		const next = waiting.shift();
		if (!next) return;
		lastCall = clock;
		if (next.start) {
			engine.play(next);
			return;
		}
		engine.goWhen(next.when || {});
		engine.callIn(next);
	}

	function inSight(c) {
		const x = c.x - yard.camera();
		return c.def.bird !== false && !c.hidden && x > 0 && x < yard.W;
	}

	function lookAfter(c) {
		const code = c.def.code;
		if (!born.has(c)) born.set(c, clock);
		if (clock - born.get(c) > STAYS_AT_MOST) troubles[code + ' never leaves'] = true;
		if (!isFinite(c.x) || !isFinite(c.y)) troubles[code + ' has no place'] = true;
		if (c.x > -60 && c.x < yard.WW + 110 && c.y > -90 && c.y < 160) {
			lost.delete(c);
			return;
		}
		if (!lost.has(c)) lost.set(c, clock);
		if (clock - lost.get(c) > LOST_AFTER) troubles[code + ' is lost outside the yard'] = true;
	}

	WIBirds.addAmbience({ update: function (dt) {
		clock += dt;
		// Not too many at once: a full yard sends the longest visitor home,
		// which would hide one that's stuck.
		if (clock > nextCall && api.critters().length <= COMPANY) {
			nextCall = clock + CALL_EVERY;
			callNext();
		}
		api.critters().forEach(lookAfter);
		alone = api.critters().some(inSight) ? 0 : alone + dt;
		if (alone > ALONE_AT_MOST) troubles['no bird on screen for ' + ALONE_AT_MOST + ' seconds'] = true;
		playing.forEach(function (since, name) {
			if (clock - since > SCENE_AT_MOST) troubles['"' + name + '" never ends'] = true;
		});
	} });

	window.yardReport = function () {
		// newcomers after the last call don't count, or it would never be over
		const staying = api.critters().filter(function (c) { return born.get(c) <= lastCall; });
		return {
			called: called, seen: born.size, minutes: clock / 60, troubles: Object.keys(troubles),
			over: !waiting.length && !playing.size && !staying.length
		};
	};
}

// An error's message, with the yard script and line it comes from.
function inShort(e) {
	const at = /wi-birds\/([\w/-]+\.js)[^:\s]*:(\d+)/.exec(e.stack);
	return e.message.split('\n')[0] + (at ? ' (' + at[1] + ', line ' + at[2] + ')' : '');
}

async function check(browser, url, season) {
	const page = await (await browser.newContext({ viewport: { width: 900, height: 700 } })).newPage();
	const troubles = [];
	page.on('pageerror', function (e) { troubles.push(inShort(e)); });
	page.on('response', function (r) {
		if (r.url().startsWith(url) && r.status() >= 400) troubles.push('missing: ' + r.url().slice(url.length));
	});
	// only the yard itself: no fonts, no visitor counting
	await page.route('**/*', function (route) {
		return route.request().url().startsWith(url) ? route.continue() : route.abort();
	});
	// The check looks at what critters do, not at the picture, so skip the
	// slow part of drawing it.
	await page.addInitScript(function () {
		const proto = CanvasRenderingContext2D.prototype, drawImage = proto.drawImage;
		proto.drawImage = function () {
			if (this.canvas.id !== 'birdfeeder') drawImage.apply(this, arguments);
		};
	});
	await page.clock.install({ time: new Date(DAYS[season] + 'T12:00:00-06:00') });
	let report = { called: 0, seen: 0, minutes: 0, troubles: [], over: false };
	try {
		await page.goto(url + '/wi-birds/');
		await page.clock.runFor(1500);
		await page.waitForSelector('.shelf-tile', { timeout: 20000 }); // the list is there once every picture is
		await page.evaluate(watchTheYard, season);
		const speed = page.locator('#birdfeeder-speed');
		await speed.click();
		await speed.click(); // as fast as it goes
		for (let i = 0; i < ROUNDS && !report.over && !troubles.length && !report.troubles.length; i++) {
			await page.clock.runFor(5000);
			report = await page.evaluate(function () { return window.yardReport(); });
		}
		if (!report.over && !troubles.length && !report.troubles.length) troubles.push('not everybody got their turn');
	} catch (e) {
		// if the yard's own script failed, its error is in the list already
		if (!troubles.length) troubles.push(inShort(e));
	}
	await page.close();
	return Object.assign(report, { troubles: Array.from(new Set(troubles.concat(report.troubles))) });
}

(async function () {
	const server = await serve();
	const browser = await chromium.launch();
	let failed = false;
	try {
		await Promise.all(Object.keys(DAYS).map(async function (season) {
			const r = await check(browser, 'http://127.0.0.1:' + server.address().port, season);
			failed = failed || r.troubles.length > 0;
			console.log((r.troubles.length ? 'FAIL ' : 'ok   ') + season + ': ' + r.called + ' critters and scenes called, ' +
				r.seen + ' critters came by in ' + Math.round(r.minutes) + ' yard minutes');
			r.troubles.forEach(function (t) { console.log('       ' + t); });
		}));
	} finally {
		await browser.close();
		server.close();
	}
	process.exitCode = failed ? 1 : 0;
})();
