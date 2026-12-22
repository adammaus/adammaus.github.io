/*
 * WI Birds critters: moths, and a woolly bear.
 *
 * On warm nights moths flutter through the yard and settle on the oak's bark
 * for a while. Miller moths are the common ones, and what the bat comes for
 * (bat.js). Isabella tiger moths turn up in summer; the big Luna and Cecropia
 * moths are a rare treat. The Isabella's caterpillar, the woolly bear, humps
 * across the lawn on fall days and curls up when something scares it.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard, W = Y.W;
	var rand = Y.rand, chance = Y.chance;

	var BEAT = ['fly_a', 'fly_b', 'fly_c', 'fly_b'];

	// Flutter to a point the long way: loops and jitters on top of the line.
	function flutter(x, y, pace) {
		var sx, sy, dur, w1, w2;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				dur = Math.max(0.8, Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy)) / pace.speed);
				w1 = rand(0, 6);
				w2 = rand(0, 6);
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur), ends = Math.max(0, Math.min(1, t, dur - t)), k = pace.loop * ends;
				c.x = sx + (x - sx) * p + (Math.sin(t * 2.3 + w1) + Math.sin(t * 5.1 + w2) * 0.4) * k;
				c.y = sy + (y - sy) * p + (Math.cos(t * 2.9 + w2) + Math.sin(t * 6.7 + w1) * 0.4) * k * 0.8;
				c.frame = BEAT[Math.floor(t / pace.beat) % 4];
				return p >= 1;
			}
		};
	}

	function moth(o) {
		var pace = o.pace;

		// somewhere on the bark to sit with its wings spread
		function perch(c) {
			if (Y.sceneOf(c.x) === 0) return { x: Y.OX + 268, y: rand(o.big ? 98 : 20, o.big ? 108 : 60) };
			return o.big ? null : { x: Y.BOX_X + rand(-4, 5), y: 76 }; // the front of the birdhouse
		}

		function decide(c, api) {
			if (--c.visits < 0) { api.leave(c); return; }
			var left = Y.sceneOf(c.x < 0 ? 0 : c.x) * W, at = chance(0.3) && c.flown ? perch(c) : null;
			if (at) {
				c.push(flutter(at.x, at.y, pace), api.pose('rest', rand(4, 10)), api.pose('fly_a', 0.2), api.pose('rest', 0.5));
				return;
			}
			c.flown = true;
			c.push(flutter(left + rand(40, W - 50), rand(-10, 105), pace));
		}

		WIB.addSpecies({
			code: o.code,
			bird: false,
			name: o.name,
			url: o.url,
			sheet: 'moth-' + o.code + '.png',
			w: o.w, h: o.h,
			frames: ['rest', 'fly_a', 'fly_b', 'fly_c'],
			thumb: 'rest',
			anchor: { rest: [o.w / 2 | 0, o.h / 2], fly_a: [o.w / 2 | 0, o.h / 2], fly_b: [o.w / 2 | 0, o.h / 2], fly_c: [o.w / 2 | 0, o.h / 2] },
			kit: 'flier',
			layer: 1,
			fearless: true,
			when: { seasons: o.seasons, times: ['night'], weight: o.weight, max: o.max },
			init: function (c) {
				var right = chance(0.5);
				c.x = Y.view.scene * W + (right ? W + 15 : -15);
				if (c.x > W - 20 && c.x < W) c.x = W + 4; // out from behind the oak
				c.y = rand(0, 90);
				c.frame = 'fly_a';
				c.visits = Math.floor(rand(4, 9));
			},
			leave: function (c, api) {
				var left = Y.sceneOf(c.x) * W;
				c.push(flutter(c.x < left + W / 2 ? left - 20 : left + W + 20, rand(-20, 60), pace), api.call(api.gone));
			},
			decide: decide,
			still: function (api, make) {
				var a = make();
				a.x = o.still[0]; a.y = o.still[1]; a.frame = 'rest';
				return [a];
			}
		});
	}

	var TAXA = 'https://www.inaturalist.org/taxa/';
	moth({
		code: 'miller', name: 'Miller Moth', url: TAXA + '84663-Euxoa-auxiliaris', w: 9, h: 10,
		seasons: ['spring', 'summer', 'fall'], weight: 1.2, max: 3, pace: { speed: 26, loop: 9, beat: 0.05 }, still: [Y.OX + 262, 40]
	});
	moth({
		code: 'isab', name: 'Isabella Tiger Moth', url: TAXA + '59675-Pyrrharctia-isabella', w: 20, h: 16,
		seasons: ['summer'], weight: 0.5, max: 2, pace: { speed: 24, loop: 8, beat: 0.07 }, still: [Y.BOX_X, 78]
	});
	moth({
		code: 'luna', name: 'Luna Moth', url: TAXA + '47916-Actias-luna', w: 26, h: 28, big: true,
		seasons: ['spring', 'summer'], weight: 0.2, max: 1, pace: { speed: 20, loop: 10, beat: 0.11 }, still: [Y.OX + 268, 104]
	});
	moth({
		code: 'cecr', name: 'Cecropia Moth', url: TAXA + '81582-Hyalophora-cecropia', w: 32, h: 24, big: true,
		seasons: ['spring', 'summer'], weight: 0.15, max: 1, pace: { speed: 22, loop: 9, beat: 0.12 }, still: [W + 200, 60]
	});

	// ------------------------------------------------------- the woolly bear

	WIB.addSpecies({
		code: 'woolly',
		bird: false,
		name: 'Woolly Bear',
		note: 'grows up to be an Isabella Tiger Moth',
		url: TAXA + '59675-Pyrrharctia-isabella',
		sheet: 'woolly.png',
		w: 20, h: 10,
		frames: ['a', 'b', 'curl'],
		thumb: 'a',
		anchor: { a: [10, 10], b: [10, 10], curl: [10, 10] },
		kit: 'walker',
		gait: { speed: 9, frames: ['a', 'b'], frameTime: 0.28 },
		when: { seasons: ['fall'], times: ['day', 'dusk'], weight: 0.5, max: 1 },
		init: function (c) {
			c.y = Y.GROUND + 9; // out on the open lawn
			c.scene = Y.view.scene;
			// in the garden the raised bed is in the way: come out from beside it
			c.x = c.scene * W + (c.scene ? 250 : c.face > 0 ? -12 : W - 70);
			if (c.scene) c.face = -1;
			c.x0 = c.x;
		},
		// curls up tight and plays dead
		holdStill: function (c, api) {
			c.clear();
			c.push(api.pose('curl', rand(4, 8)));
			return true;
		},
		leave: function (c, api) {
			var to = c.scene ? W + 184 : c.face > 0 ? W - 70 : -14;
			c.push(api.walk(to - c.x, 9, ['a', 'b'], 0.28), api.call(api.gone));
		},
		decide: function (c, api) {
			var end = c.scene ? W + 186 : c.face > 0 ? W - 70 : -14, left = Math.abs(end - c.x);
			if (left < 20) { api.leave(c); return; }
			c.push(api.walk(c.face * Math.min(left, rand(18, 50)), 9, ['a', 'b'], 0.28), api.pose('a', rand(0.4, 1.5)));
			if (chance(0.12)) c.push(api.pose('curl', rand(2, 4)), api.pose('a', 0.6));
		},
		still: function (api, make) {
			var a = make();
			a.x = Y.OX + 60; a.y = Y.GROUND + 9; a.frame = 'a'; a.face = 1;
			return [a];
		}
	});
})();
