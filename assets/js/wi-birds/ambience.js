/*
 * WI Birds: small seasonal touches that aren't critters.
 *
 *   - snow on winter nights, in spells with clear sky between them
 *   - footprints behind anyone on the snowy ground, slowly filling in
 *   - fall leaves drifting onto the pond, each with a ripple
 *   - mist over the pond at dawn
 *   - string lights on the birdhouse in late December
 *   - a rare shooting star (an event, with a button under "Plants and yard")
 *
 * Each one is { update(dt, api), far(ctx), under(ctx), over(ctx), reset() }, all
 * optional: far draws behind the whole yard, under behind the critters and over
 * in front of them, in yard coordinates; reset runs when the season or time of
 * day changes.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addAmbience) return;
	var Y = WIB.yard;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;
	var GROUND = Y.GROUND, OY = Y.OY, WW = Y.WW, W = Y.W;

	function dot(ctx, x, y, color, w, h) {
		ctx.fillStyle = color;
		ctx.fillRect(Math.round(x), Math.round(y), w || 1, h || 1);
	}

	// ------------------------------------------------- snow on winter nights

	var snow = { flakes: [], falling: true, spell: 0 };
	var FLAKES = 150; // across both scenes

	function flake(anywhere) {
		var near = chance(0.35);
		return {
			x: rand(0, WW), y: anywhere ? rand(-OY, GROUND) : -OY - rand(0, 12),
			vy: near ? rand(11, 16) : rand(6, 10), sway: rand(2, 5), t: rand(0, 6),
			floor: near ? GROUND + rand(4, 20) : GROUND + rand(-1, 4),
			size: near && chance(0.3) ? 2 : 1, color: near ? '#f4f7fa' : '#a9b6d2'
		};
	}
	function snowy() { return Y.isWinter() && Y.isNight(); }

	WIB.addAmbience({
		reset: function () {
			snow.flakes = [];
			if (!snowy()) return;
			snow.falling = true;
			snow.spell = rand(90, 240);
			for (var i = 0; i < FLAKES; i++) snow.flakes.push(flake(true));
		},
		update: function (dt) {
			if (!snowy()) return;
			snow.spell -= dt;
			if (snow.spell <= 0) {
				snow.falling = !snow.falling;
				snow.spell = snow.falling ? rand(90, 240) : rand(60, 180);
			}
			if (snow.falling && snow.flakes.length < FLAKES && chance(10 * dt)) snow.flakes.push(flake(false));
			snow.flakes = snow.flakes.filter(function (f) {
				f.t += dt;
				f.y += f.vy * dt;
				f.x += Math.sin(f.t * 1.1) * f.sway * dt;
				return f.y < f.floor;
			});
		},
		over: function (ctx) {
			snow.flakes.forEach(function (f) { dot(ctx, f.x, f.y, f.color, f.size, f.size); });
		}
	});

	// ------------------------------------------------ footprints in the snow

	var prints = [];
	var PRINT_LIFE = 75; // seconds to fill in, sooner while it snows

	// one print, or a fresher old one where the snow is already trampled
	function stamp(x, y) {
		for (var i = 0; i < prints.length; i++) {
			if (Math.abs(prints[i].x - x) < 4 && Math.abs(prints[i].y - y) < 2) { prints[i].life = PRINT_LIFE; return; }
		}
		prints.push({ x: x, y: y, life: PRINT_LIFE });
	}

	WIB.addAmbience({
		reset: function () { if (!Y.isWinter()) prints = []; },
		update: function (dt, api) {
			if (!Y.isWinter()) return;
			var age = dt * (snowy() && snow.falling ? 2.5 : 1);
			prints.forEach(function (p) { p.life -= age; });
			prints = prints.filter(function (p) { return p.life > 0; });
			api.critters().forEach(function (c) {
				if (c.def.ownTracks || c.hidden || c.y !== GROUND) { c.printX = null; return; }
				if (c.hopY) { c.hopped = true; return; }
				var both = c.hopped || c.printX == null; // landed: two feet side by side
				if (!both && Math.abs(c.x - c.printX) < 4) return;
				if (c.hopped && c.printX != null && Math.abs(c.x - c.printX) < 2) { c.hopped = false; return; }
				c.hopped = false;
				c.printX = c.x;
				c.foot = !c.foot;
				var row = GROUND + Math.floor(rand(0, 4));
				if (both || c.foot) stamp(c.x - 1, row);
				if (both || !c.foot) stamp(c.x + (both ? 1 : 0), row + 2);
				if (prints.length > 260) prints.splice(0, prints.length - 260);
			});
		},
		under: function (ctx) {
			var color = { night: '#46546f', dusk: '#a596ab', dawn: '#b5a5ac' }[Y.timeOfDay()] || '#a3b4c8';
			prints.forEach(function (p) {
				ctx.globalAlpha = Math.min(1, p.life / PRINT_LIFE * 1.4);
				dot(ctx, p.x, p.y, color, 2, 1);
			});
			ctx.globalAlpha = 1;
		}
	});

	// ---------------------------------------- the pond: leaves, ripples, mist

	// the water's middle and half-widths (the ellipse drawn in scenery.js)
	var POND = { x: W + (Y.POND.x0 + Y.POND.x1) / 2, y: 139.5, rx: 66, ry: 6 };
	var leaves = [], ripples = [];

	function onPond(x, y) {
		var dx = (x - POND.x) / POND.rx, dy = (y - POND.y) / POND.ry;
		return dx * dx + dy * dy <= 1;
	}

	// a ring spreading over the water from x, y (yard coordinates)
	WIB.ripple = function (x, y) { ripples.push({ x: x, y: y, t: 0 }); };

	WIB.addAmbience({
		reset: function () { leaves = []; ripples = []; },
		update: function (dt) {
			if (chance(Y.leafFallRate() * 0.4 * dt) && leaves.length < 8) {
				var a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 0.8;
				leaves.push({
					// from the lower limb's leaves to somewhere on the water
					x: W + rand(42, 116), y: rand(52, 64), floor: POND.y + Math.sin(a) * r * POND.ry,
					t: rand(0, 6), vy: rand(8, 12), drift: rand(1, 4), life: 30, color: pick(Y.FOLIAGE[Y.foliage()].colors)
				});
			}
			leaves = leaves.filter(function (l) {
				l.t += dt;
				if (!l.afloat) {
					l.y += l.vy * dt;
					l.x += (l.drift + Math.sin(l.t * 2.2) * 10) * dt;
					if (l.y >= l.floor) {
						l.y = l.floor;
						l.afloat = true;
						WIB.ripple(l.x, l.y);
					}
				} else {
					l.life -= dt;
					var nx = l.x + l.drift * 0.4 * dt;
					if (onPond(nx + 2, l.y)) l.x = nx;
				}
				return l.life > 0;
			});
			ripples = ripples.filter(function (r) { r.t += dt; return r.t < 1.8; });
		},
		under: function (ctx) {
			ripples.forEach(function (r) {
				ctx.globalAlpha = 1 - r.t / 1.8;
				[r.t, r.t - 0.5].forEach(function (t) {
					if (t <= 0) return;
					var rx = 2 + t * 8, ry = rx * 0.3;
					for (var a = 0; a < 6.28; a += 0.25) {
						var x = r.x + Math.cos(a) * rx, y = r.y + Math.sin(a) * ry;
						if (onPond(x, y)) dot(ctx, x, y, '#84b6d6');
					}
				});
			});
			leaves.forEach(function (l) {
				if (!l.afloat) return;
				ctx.globalAlpha = Math.min(1, l.life / 4);
				dot(ctx, l.x, l.y, l.color, 2, 1);
			});
			ctx.globalAlpha = 1;
		},
		over: function (ctx) {
			leaves.forEach(function (l) {
				if (!l.afloat) dot(ctx, l.x, l.y, l.color, Math.sin(l.t * 2.2) > 0.6 ? 1 : 2, 1);
			});
		}
	});

	// Long flat wisps sliding back and forth over the water.
	var WISPS = [];
	for (var i = 0; i < 9; i++) {
		WISPS.push({ x: W + 24 + (i * 53) % 160, y: 119 + i * 2.5, w: 44 + (i * 29) % 40, t: i * 1.7, pace: 0.1 + (i % 4) * 0.035 });
	}
	var mistClock = 0;
	WIB.addAmbience({
		update: function (dt) { mistClock += dt; },
		over: function (ctx) {
			if (Y.timeOfDay() !== 'dawn') return;
			ctx.fillStyle = '#fbeee6';
			WISPS.forEach(function (m) {
				var x = m.x + Math.sin(mistClock * m.pace + m.t) * 16;
				ctx.globalAlpha = 0.34 + 0.1 * Math.sin(mistClock * 0.3 + m.t);
				[[10, 1], [3, 1], [0, 2], [5, 1], [14, 1]].reduce(function (y, row) {
					ctx.fillRect(Math.round(x + row[0]), y, m.w - row[0] * 2, row[1]);
					return y + row[1];
				}, Math.round(m.y));
			});
			ctx.globalAlpha = 1;
		}
	});

	// ------------------------------------- string lights on the birdhouse

	var BULBS = ['#ff5a4e', '#ffd24a', '#58c46a', '#5aa8ff'];
	var STRING = []; // [x, y] of each bulb, in yard coordinates
	(function hang() {
		var x = Y.BOX_X, i;
		for (i = 0; i < 9; i++) STRING.push([x - 11 + i * 3, 62 - Math.round(i * 0.6) + (i % 2)]); // under the eave
		for (i = 1; i < 6; i++) STRING.push([x - 10, 62 + i * 3], [x + 11, 58 + i * 4]); // down both sides
		for (i = 0; i < 6; i++) STRING.push([x - 1 + (i % 2) * 3, 83 + i * 4]); // wound around the pole
	})();
	var bulbClock = 0;
	WIB.addAmbience({
		update: function (dt) { bulbClock += dt; },
		under: function (ctx) {
			if (Y.specialDay() !== 'lights' && !Y.isDecked()) return;
			var dark = Y.isNight() || Y.timeOfDay() === 'dusk';
			STRING.forEach(function (b, n) {
				var color = BULBS[n % BULBS.length];
				var bright = Math.sin(bulbClock * 1.6 + n * 2.1) > -0.6; // each one winks now and then
				if (dark && bright) {
					ctx.globalAlpha = 0.3;
					dot(ctx, b[0] - 1, b[1], color, 3, 1);
					dot(ctx, b[0], b[1] - 1, color, 1, 3);
				}
				ctx.globalAlpha = bright ? 1 : 0.55;
				dot(ctx, b[0], b[1], color);
			});
			ctx.globalAlpha = 1;
		}
	});

	// ------------------------------------------------------ a shooting star

	WIB.addEvent({
		name: 'Shooting star',
		when: { times: ['night'] },
		every: [1500, 5400], // very rare
		start: function (api) {
			// only on a clear night: let the snow stop
			if (snow.falling) { snow.falling = false; snow.spell = rand(60, 180); }
			var dir = pick([-1, 1]);
			var s = { t: 0, wait: snow.flakes.length ? 1 : 0.2, dir: dir, x: Y.camera() + (dir > 0 ? rand(70, 130) : rand(170, 230)), y: rand(-34, -22), path: [] };
			// it passes behind the oak and the clouds of leaves: note which
			// steps of its path are open sky
			var sky = Y.SKY.night.bands.concat(['#dfe6f7', '#8494c0', '#ffffff', '#6f80ad']);
			var STEPS = 90, x0 = Math.round(Math.min(s.x, s.x + dir * STEPS)), y0 = Math.round(s.y), wide = STEPS + 1;
			var pixels = api.scenery.getContext('2d').getImageData(x0, y0 + OY, wide, STEPS).data;
			for (var i = 0; i < STEPS; i++) {
				var x = Math.round(s.x + dir * i), y = Math.round(s.y + i * 0.36);
				var at = ((y - y0) * wide + x - x0) * 4;
				var hex = '#' + [0, 1, 2].map(function (k) { return ('0' + pixels[at + k].toString(16)).slice(-2); }).join('');
				s.path.push({ x: x, y: y, open: sky.indexOf(hex) >= 0 });
			}
			return s;
		},
		update: function (s, dt) {
			if (s.wait > 0) { s.wait -= dt; return false; }
			s.t += dt;
			return s.t > 1.2;
		},
		draw: function (ctx, s) {
			if (s.wait > 0) return;
			var head = Math.floor(s.t / 0.9 * 90);
			for (var k = 0; k < 26; k++) {
				var p = s.path[head - k];
				if (!p || !p.open) continue;
				ctx.globalAlpha = Math.pow(1 - k / 26, 1.5);
				dot(ctx, p.x, p.y, k < 3 ? '#ffffff' : '#cfdcff');
			}
			ctx.globalAlpha = 1;
		}
	});

	// ------------------------------------------------------- dropped things

	// Something small that falls and lies there for a while: an owl's pellet,
	// a dove's feather. WIB.drop({ art: image of w x h cells, w, h, x, y (its
	// middle), falling: cells to cycle through, every (seconds a cell),
	// atRest: cell, floats, life: seconds on the ground })
	var dropped = [];
	WIB.drop = function (d) {
		d.x0 = d.x;
		d.t = d.vy = d.lying = 0;
		dropped.push(d);
	};

	WIB.addAmbience({
		update: function (dt) {
			dropped.forEach(function (d) {
				var floor = Y.GROUND + 1 - d.h / 2;
				d.t += dt;
				if (d.y >= floor) { d.lying += dt; return; }
				if (d.floats) {
					d.y += 11 * dt; // side to side on the way down
					d.x = d.x0 + Math.sin(d.t * 2.2) * 5;
				} else {
					d.vy += 160 * dt;
					d.y += d.vy * dt;
				}
				d.y = Math.min(floor, d.y);
			});
			dropped = dropped.filter(function (d) { return d.lying < d.life; });
		},
		under: function (ctx) {
			dropped.forEach(function (d) {
				if (!d.art || !d.art.naturalWidth) return;
				var cell = d.lying ? d.atRest : d.falling[Math.floor(d.t / d.every) % d.falling.length];
				ctx.globalAlpha = Math.min(1, (d.life - d.lying) / 4);
				ctx.drawImage(d.art, cell * d.w, 0, d.w, d.h, Math.round(d.x - d.w / 2), Math.round(d.y - d.h / 2), d.w, d.h);
				ctx.globalAlpha = 1;
			});
		}
	});
})();
