/*
 * WI Birds species: American Goldfinch (AMGO).
 *
 * Here all year, in little flocks of two or three. Bright yellow and black
 * males and olive-yellow females in summer; in winter everyone wears the
 * same drab olive-brown. Roller-coaster flight: a few flaps, then a deep
 * swoop with the wings tucked, calling "po-ta-to-chip" on each rise.
 * Shares the tray and pecks seed, hangs upside down under the suet cage,
 * and sips at the bird bath rim.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	// The winter row is a season, not a sex: everyone switches to it in winter.
	function dress(c) {
		var row = Y.isWinter() ? 2 : c.female ? 1 : 0;
		c.row = row;
		c.sex = c.def.sexes[row];
	}

	// fly with the "po-ta-to-chip" call
	function flyTo(c, api, spot) {
		api.claim(c, spot); // right away, before another goldfinch picks it too
		c.push(api.set('chip', true), api.fly(spot), api.set('chip', false));
	}

	function crumb(api) {
		return api.call(function (c) {
			api.particle({
				x: c.x + c.face * rand(5, 9), y: c.y - rand(1, 3), vx: c.face * rand(5, 15), vy: rand(-15, -5),
				color: pick(['#3a2a1a', '#d6be6e']), floor: Y.GROUND - 1, life: 2
			});
		});
	}

	function splash(api) {
		return api.call(function (c) {
			api.particle({
				x: c.x + c.face * rand(6, 9), y: c.y - 1, vx: rand(-15, 15), vy: rand(-30, -15),
				color: chance(0.5) ? '#7fc0ea' : '#bfe4f7', floor: Math.max(Y.GROUND - 1, c.y + 2), life: 0.5
			});
		});
	}

	function lookAround(c, api) {
		c.push(api.pose('perch', rand(0.3, 0.7)));
		var n = Math.floor(rand(2, 5));
		for (var i = 0; i < n; i++) {
			c.push(pick([api.pose('look', rand(0.3, 0.8)), api.pose('front', rand(0.4, 1)),
				api.pose('blink', 0.12), api.pose('perch', rand(0.3, 0.7))]));
		}
		c.push(api.pose('perch', rand(0.2, 0.5)), api.pose('perch_blink', 0.12), api.pose('perch', 0.2));
	}

	// whoever arrives first may bring a friend or two
	function bringFriends(c, api) {
		var n = Math.floor(rand(1, 3));
		for (var i = 0; i < n && api.countOf(c.def) < api.maxOf(c.def) && !api.full(); i++) {
			var f = api.spawn(c.def);
			f.friend = true;
			f.x = c.x - rand(8, 30);
			f.y = c.y + rand(-10, 10);
		}
	}

	function goFeed(c, api) {
		var options = [];
		api.freeSpots('tray').forEach(function (k) { options.push(k, k); });
		api.freeSpots('hang').forEach(function (k) { options.push(k); });
		if (!options.length) return false;
		var spot = pick(options);
		c.visits--;
		flyTo(c, api, spot);
		var n;
		if (SPOTS[spot].kind === 'tray') {
			c.push(api.pose('perch', rand(0.3, 0.6)));
			n = Math.floor(rand(4, 9));
			for (var i = 0; i < n; i++) {
				c.push(api.pose('peck', 0.15), crumb(api), api.pose('perch', rand(0.2, 0.6)));
				if (chance(0.15)) c.push(api.pose('look', rand(0.3, 0.6)));
			}
		} else {
			// upside down under the suet cage
			n = Math.floor(rand(3, 8));
			for (var j = 0; j < n; j++) c.push(api.pose('hang', rand(0.3, 0.9)), api.pose('hang_peck', 0.16), crumb(api));
			c.push(api.pose('hang', rand(0.3, 0.7)));
		}
		return true;
	}

	// Dip to the water, then tip the head back to swallow.
	function goBath(c, api) {
		var rims = api.freeSpots(Y.canDrink);
		if (!rims.length) return false;
		flyTo(c, api, pick(rims));
		c.push(api.pose('perch', rand(0.3, 0.6)));
		var sips = Math.floor(rand(2, 5));
		for (var i = 0; i < sips; i++) {
			c.push(api.pose('peck', 0.3), splash(api), api.pose('sip', rand(0.4, 0.7)), api.pose('perch', rand(0.2, 0.5)));
		}
		lookAround(c, api);
		return true;
	}

	// Fall and winter: picking seeds out of a coneflower or black-eyed Susan
	// head in the garden (likelier when the garden is on screen).
	function goSeedHead(c, api, odds) {
		if (!Y.seedSeason() || !chance(Y.view.scene === 1 ? odds * 3 : odds)) return false;
		var heads = api.freeSpots('seedHead');
		if (!heads.length) return false;
		flyTo(c, api, pick(heads));
		c.push(api.pose('perch', rand(0.3, 0.5)));
		var pecks = Math.floor(rand(4, 8));
		for (var i = 0; i < pecks; i++) {
			c.push(api.pose('peck', rand(0.15, 0.25)), api.pose('perch', rand(0.2, 0.5)));
			if (chance(0.2)) c.push(api.pose('look', rand(0.3, 0.6)));
		}
		return true;
	}

	function goBranch(c, api) {
		var spots = api.freeSpots('branch');
		if (!spots.length) return false;
		flyTo(c, api, pick(spots));
		return true;
	}

	function decide(c, api) {
		dress(c);
		var kind = c.spot ? SPOTS[c.spot].kind : null;

		if (!kind) {
			// just arrived from off-screen
			if (!c.friend) {
				c.friend = true;
				bringFriends(c, api);
			}
			if (goSeedHead(c, api, 0.15) || api.goSnowman(c, 0.2)) return;
			if (!goFeed(c, api) && !goBranch(c, api)) api.leave(c);
			return;
		}

		if (kind === 'seedHead') {
			c.visits--;
			if (c.visits > 0 && goSeedHead(c, api, 0.3)) return;
			if (!goBranch(c, api)) api.leave(c);
			return;
		}

		if (kind === 'branch') {
			c.face = -1; // face the feeder
			if (!c.looked) {
				c.looked = true;
				lookAround(c, api);
				return;
			}
			c.looked = false;
			if (!c.drank && chance(0.3) && goBath(c, api)) {
				c.drank = true;
				return;
			}
			if (c.visits > 0 && (goSeedHead(c, api, 0.2) || api.goSnowman(c, 0.2))) return;
			if (c.visits > 0 && goFeed(c, api)) return;
			api.leave(c);
			return;
		}

		// done at the tray, suet, bath or snowman
		if (c.visits > 0 && chance(0.35) && goFeed(c, api)) return;
		if (!c.drank && chance(0.25) && goBath(c, api)) {
			c.drank = true;
			return;
		}
		if (!goBranch(c, api)) api.leave(c);
	}

	// "po-ta-to-chip": four little notes off the bill, on each rising burst
	function drawChip(ctx, c, box) {
		if (c.frame !== 'up' && c.frame !== 'down') return;
		var n = 1 + Math.floor((c.t * 8) % 4);
		var x = c.face > 0 ? box.x + 29 : box.x + c.def.w - 30, y = box.y + (c.frame === 'down' ? 2 : 17);
		ctx.fillStyle = '#ffffff';
		for (var i = 0; i < n; i++) ctx.fillRect(x + c.face * i * 2, y - (i % 2) - 1, 1, 1);
	}

	// where a party hat (hats.js) sits, for the New Year's party (events/party.js)
	var BRIM = {
		front: [11, 13], look: [11, 12], perch: [19, 11], hop_crouch: [19, 12], hop_air: [20, 8], up: [19, 17],
		down: [20, 2], glide: [19, 17], tuck: [19, 17], blink: [11, 13], perch_blink: [19, 11]
	};

	WIB.addSpecies({
		code: 'amgo',
		name: 'American Goldfinch',
		url: 'https://www.inaturalist.org/taxa/145310-Spinus-tristis',
		sheet: 'amgo.png',
		w: 28, h: 28,
		sexes: ['m', 'f', 'w'], // atlas rows: summer male, summer female, winter (both)
		frames: ['front', 'blink', 'look', 'perch', 'peck', 'hang', 'hang_peck', 'hop_crouch', 'hop_air',
			'sip', 'up', 'down', 'glide', 'tuck',
			'perch_blink'],
		anchor: {
			front: [14, 28], blink: [14, 28], look: [14, 28], perch: [16, 28], peck: [16, 28],
			hang: [16, 0], hang_peck: [15, 0], hop_crouch: [16, 28], hop_air: [16, 25], sip: [16, 28],
			up: [14, 26], down: [14, 11], glide: [14, 26], tuck: [14, 26],
			perch_blink: [16, 28]
		},
		brim: BRIM,
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			// roller-coaster: a burst of flaps, then a deep swoop with wings tucked
			tucked: 'tuck',
			undulate: { period: 0.6, flap: 0.45, amp: 5 },
			glide: 'glide',
			landFrame: function (kind) { return kind === 'hang' ? 'hang' : 'perch'; }
		},
		// year-round, dawn to dusk, a small flock at a time
		when: { times: ['dawn', 'day', 'dusk'], weight: 2, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.female = chance(0.5);
			dress(c);
			c.visits = Math.floor(rand(2, 5));
			c.chip = false;
		},
		onFlush: function (c) { c.chip = false; },
		decide: decide,
		drawExtra: function (ctx, c, box) { if (c.chip) drawChip(ctx, c, box); },
		still: function (api, make) {
			var a = make(), b = make();
			a.female = false; b.female = true;
			dress(a); dress(b);
			a.x = SPOTS.tray1.x; a.y = SPOTS.tray1.y; a.frame = 'perch'; a.face = -1;
			b.x = SPOTS.hang.x; b.y = SPOTS.hang.y; b.frame = 'hang'; b.face = 1;
			return [a, b];
		}
	});
})();
