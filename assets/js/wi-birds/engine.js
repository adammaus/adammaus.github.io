/*
 * WI Birds: the engine.
 *
 * Runs the critters that species files register with WIBirds.addSpecies()
 * and the yard events they register with WIBirds.addEvent(). Handles the
 * animation loop, drawing, hover and click, the Pause, Speed and
 * season/time buttons, reduced motion, and a hidden test panel (add ?debug to
 * the URL). The "Who's around" list under the yard is in list.js.
 *
 * A species file describes one critter:
 *
 *   WIBirds.addSpecies({
 *     code: 'bcch', name: 'Black-capped Chickadee', url: 'https://www.inaturalist.org/...',
 *     sheet: 'bcch.png', size: 20, frames: [...], anchor: { frame: [x, y] },
 *     // or w and h instead of size for frames wider than tall (long tails)
 *     sexes: ['m', 'f'],   // optional: one atlas row per sex, same frames;
 *                          // each critter gets c.sex and draws from its row
 *     closeup: 'x.png',    // optional: its picture in the list, when the yard one is tiny
 *     note: '...',         // optional: added to its name when hovered or tapped
 *     kit: 'flier' | 'walker' | 'climber',      // how it arrives and leaves
 *     bird: false,         // optional: not a bird, so no banding code in the list
 *     when: { seasons: [...], times: [...], weight: 1, max: 3 }, // max at once, default 3
 *           // optional byTime: { dawn: 2 } overrides weight at that time of
 *           // day; bySeason: { summer: 0.5 } makes it that many times as likely
 *     init(c), decide(c, api), drawExtra(ctx, c, box, api), drawUnder(ctx, c, box, api),
 *     // a critter with c.hidden set isn't drawn (a wren inside its nest box);
 *     // c.upright stands it on end, feet to the right (a caterpillar on a stem);
 *     // of one with c.within, a list of boxes, only what falls inside them
 *     // shows (a swallow looking out of the nest box)
 *     leave(c, api),       // optional: its own way out, instead of the kit's
 *     flee(c, api),        // optional: its own way to bolt (a frog dives in)
 *     scene: 1,            // optional: the only scene it lives in; Call one in goes there
 *     haunts: 0,           // optional: where it spends nearly all its time (woodpeckers
 *                          // and their oak), so no company for the other scene
 *     broad: 40,           // optional: how close to its spot (px) nobody else fits
 *     big: true,           // optional: stands large in the foreground, so only one of
 *                          // these per scene: the one before it moves on
 *     owl: true,           // optional: keeps its distance from other owls (api.apart)
 *     distant: true,       // optional: far off, behind everything in the yard, so
 *                          // it's no company for the birds in it
 *     haze(),              // optional: how far it fades toward the sky (0 to 1) this
 *                          // hour. For what is drawn small and without an outline
 *     residents() -> [...], // optional: always there while in season (the cows on
 *                          // the hill); its file moves and draws them itself
 *     brim: {...},         // optional: it can wear a hat, see hats.js; dressesUp: true
 *                          // puts one on it for the holidays
 *     still(api) -> critters
 *   });
 *
 * decide() is called whenever a critter has nothing left to do; it queues
 * tasks (pose, fly, hop, walk, climb, ...) from the api.
 *
 * An event file describes one scene:
 *
 *   WIBirds.addEvent({
 *     name: 'Crows and a mouse',   // also its button label
 *     critter: 'amcr',             // its button sits on this critter's card in
 *                                  // the list; without one, under the plants
 *     scene: 0,                    // optional: where it happens; its button goes there
 *     when: { seasons: [...], times: [...] }, every: [min, max], // seconds
 *           // optional day: 'christmas' is one of Y.specialDay()'s, and only then
 *     first: [min, max],           // optional: how long until the first one, if not every
 *     solo: true,                  // optional: no other event starts by itself while this
 *                                  // one is on, and it waits for the others to be over
 *                                  // and its scene to be on screen (the yard goes there
 *                                  // by itself if it was left alone)
 *     sound: true,                 // optional: has sound, see sound.js
 *     start(api) -> state, update(state, dt, api) -> done, draw(ctx, state)
 *   });
 */
(function () {
	'use strict';

	var WIB = window.WIBirds = window.WIBirds || {};
	var Y = WIB.yard;
	var W = Y.W, H = Y.H, OY = Y.OY, GROUND = Y.GROUND;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var STORAGE_KEY = 'birdfeeder';
	var MAX_CRITTERS = 5; // no more arrive on their own past this
	var ARRIVALS = [25, 75]; // seconds between them, less when few kinds are about (nextGap)
	var MANY_KINDS = 24; // that many or more is a full choice
	var MOST_CRITTERS = 15; // the limit with Call one in and scenes, and per scene in the still picture
	var DEFAULT_MAX = 3; // per species, unless its when.max says otherwise

	var species = {}; // code -> definition, in the order the files load
	var events = []; // yard events (hawk shadow, ...)
	var ambience = []; // snow, mist, footprints, ... (ambience.js)

	WIB.addAmbience = function (a) { ambience.push(a); };

	WIB.addSpecies = function (def) {
		def.when = def.when || {};
		def.kit = def.kit || 'flier';
		def.w = def.w || def.size;
		def.h = def.h || def.size;
		def.sprite = { image: new Image(), loaded: false, failed: false };
		species[def.code] = def;
	};

	WIB.addEvent = function (ev) {
		ev.wait = rand.apply(null, ev.first || ev.every);
		events.push(ev);
	};

	// ------------------------------------------------------------- critters

	var critters = [];
	var particles = [];
	var taken = {}; // spot name -> critter
	var activeEvents = [];
	var calmFor = 0; // seconds the yard stays empty after a scare

	// does a "when" (seasons and times, either may be left out) cover this one?
	function fits(w, s, t) {
		if (!w) return true;
		return (!w.seasons || w.seasons.indexOf(s) >= 0) && (!w.times || w.times.indexOf(t) >= 0) && (!w.day || w.day === Y.specialDay());
	}
	function inSeason(def) { return fits(def.when, Y.season(), Y.timeOfDay()); } // for critters and events alike

	// The names of the free spots of a kind ('branch'), or of those that pass
	// a filter(spot, name). In the scene on screen when it has any (birds off
	// screen carry on, but newcomers pick where you're looking).
	function freeSpots(filter) {
		if (typeof filter === 'string') return freeSpots(function (s) { return s.kind === filter; });
		var all = Object.keys(SPOTS).filter(function (k) { return !taken[k] && !squeezed(SPOTS[k]) && filter(SPOTS[k], k); });
		var here = all.filter(function (k) { return Y.sceneOf(SPOTS[k].x) === Y.view.scene; });
		return here.length ? here : all;
	}

	// no room next to somebody broad (a turkey on its limb)
	function squeezed(s) {
		return critters.some(function (c) {
			var at = c.def.broad && SPOTS[c.spot];
			return at && Math.abs(at.x - s.x) < c.def.broad && Math.abs(at.y - s.y) < 12;
		});
	}

	// whether an owl on this spot has the limb to itself; no matter to other birds
	function apart(c, s) {
		return !c.def.owl || !critters.some(function (o) {
			var at = o !== c && o.def.owl && !o.gone && SPOTS[o.spot];
			return at && Y.onTree(at) && Math.abs(at.x - s.x) < 44 && Math.abs(at.y - s.y) < 30;
		});
	}

	function groupBusy(group, me) {
		return Object.keys(taken).some(function (k) {
			return taken[k] && taken[k] !== me && SPOTS[k].group === group;
		});
	}

	function claim(c, name) {
		if (c.spot && taken[c.spot] === c) delete taken[c.spot];
		c.spot = name;
		if (name) taken[name] = c;
	}

	function Critter(def) {
		this.def = def;
		this.x = 0;
		this.y = 0;
		this.face = 1;
		this.frame = def.frames[0];
		this.spot = null;
		this.tasks = [];
		this.task = null;
		this.t = 0;
		this.gone = false;
		// birds whose sexes look different draw from their own atlas row
		this.row = def.sexes ? Math.floor(Math.random() * def.sexes.length) : 0;
		this.sex = def.sexes ? def.sexes[this.row] : null;
		KITS[def.kit].arrive(this);
		if (def.init) def.init(this);
	}

	Critter.prototype.push = function () {
		for (var i = 0; i < arguments.length; i++) this.tasks.push(arguments[i]);
	};

	Critter.prototype.clear = function () {
		this.tasks = [];
		this.task = null;
		this.hopY = 0;
	};

	Critter.prototype.update = function (dt) {
		if (this.frozen > 0) { this.frozen -= dt; return; } // holding still (a jay's hawk call)
		if (!this.task) {
			if (!this.tasks.length) {
				// e.g. night falls (critters summoned from the debug panel stay)
				if (!inSeason(this.def) && !this.leaving && !this.summoned) leave(this);
				else this.def.decide(this, api);
			}
			this.task = this.tasks.shift();
			this.t = 0;
			if (this.task && this.task.start) this.task.start(this);
		}
		if (!this.task) return;
		this.t += dt;
		if (this.task.run(this, this.t, dt)) this.task = null;
		// all the way out of the brush pile (or off some other way)
		if (this.doorway && !this.leaving && (this.face < 0 || frameBox(this).x >= this.doorway.jamb)) this.doorway = null;
	};

	// ---------------------------------------------------------------- tasks
	// Each task is { start?(c), run(c, t, dt) -> true when finished }.

	function pose(frame, secs) {
		return { run: function (c, t) { c.frame = frame; return t >= secs; } };
	}

	function faceTo(dir) {
		return { run: function (c) { c.face = dir; return true; } };
	}

	function call(fn) {
		return { run: function (c) { fn(c); return true; } };
	}

	function wait(secs) {
		return { run: function (c, t) { return t >= secs; } };
	}

	// how far along a move is at p of its time (0 to 1): slow at both ends
	function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }

	// Fly to a spot (claiming it) or to a point, in short bounding bursts. With
	// both, it takes the spot but lands at that x or y (low on the trunk, say). If
	// another critter took the spot since this was queued, the rest of the plan
	// is dropped and the critter thinks again.
	// opts: { frames: [up, down], glide, speed, landFrame(kind),
	//         flareToGround (use glide for landings on the lawn too),
	//         tucked, undulate: { period, flap, amp } for bounding flight }
	function fly(spotName, x, y, opts) {
		var sx, sy, tx, ty, dur, arc, tooLate = false;
		return {
			start: function (c) {
				if (taken[spotName] && taken[spotName] !== c) {
					tooLate = true;
					c.tasks = [];
					return;
				}
				opts = opts || c.def.flight || {};
				if (spotName) {
					claim(c, spotName);
					tx = x != null ? x : SPOTS[spotName].x;
					ty = y != null ? y : SPOTS[spotName].y;
				} else {
					claim(c, null);
					tx = x;
					ty = y;
				}
				sx = c.x;
				sy = c.y;
				var dist = Math.sqrt((tx - sx) * (tx - sx) + (ty - sy) * (ty - sy));
				dur = Math.max(0.5, dist / (opts.speed || 95));
				arc = Math.min(22, dist * 0.25);
				// fly facing the way it's going; turn to the spot's facing on landing
				if (tx !== sx) c.face = tx > sx ? 1 : -1;
			},
			run: function (c, t) {
				if (tooLate) return true;
				var p = Math.min(1, t / dur);
				var e = easeInOut(p);
				var wings = opts.frames || ['up', 'down'];
				var flapping = true;
				var bounce;
				var u = opts.undulate;
				if (u) {
					// bounding flight: rise on a burst of flaps, then sink with wings tucked
					var ph = (t % u.period) / u.period, f = u.flap;
					bounce = ph < f ? u.amp - 2 * u.amp * (ph / f) : -u.amp + 2 * u.amp * Math.pow((ph - f) / (1 - f), 2);
					bounce *= Math.min(1, p * 5, (1 - p) * 5); // ease in and out near the ends
					flapping = ph < f;
				} else {
					bounce = Math.sin(p * Math.PI * 5) * 2 * (1 - p);
				}
				c.x = sx + (tx - sx) * e;
				c.y = sy + (ty - sy) * e - Math.sin(Math.PI * p) * arc + bounce;
				if (p > 0.82 && (spotName || (opts.flareToGround && ty === GROUND)) && opts.glide) c.frame = opts.glide;
				else if (!flapping && opts.tucked) c.frame = opts.tucked;
				else c.frame = wings[Math.floor(t / 0.07) % wings.length];
				if (p >= 1) {
					c.x = tx;
					c.y = ty;
					if (spotName && SPOTS[spotName].faceRight) c.face = 1;
					if (spotName && SPOTS[spotName].faceLeft) c.face = -1;
					var kind = spotName ? SPOTS[spotName].kind : null;
					c.frame = opts.landFrame ? opts.landFrame(kind) : c.def.frames[0];
					return true;
				}
				return false;
			}
		};
	}

	// Flycatching: out from the perch in a loop after a bug, and back again.
	// Queues the whole thing. opts: { out, drop (px), frames: [up, down],
	// catchFrame (as it snaps the bug up), glide, speed }. The engine draws c.bug.
	function sally(c, opts) {
		var home = { x: c.x, y: c.y };
		var dir = c.face, out = opts.out, drop = opts.drop, dur = out / (opts.speed || 30);
		var got = chance(0.8);
		c.push(pose('perch', rand(0.6, 1.4)), call(function (b) {
			b.bug = { x: home.x + dir * (out + 12), y: home.y - 8 + drop };
		}), pose('perch', 0.5), {
			run: function (b, t) {
				// a flat ellipse: out along the bottom, back over the top
				var p = Math.min(1, t / dur), a = p * Math.PI * 2;
				b.x = home.x + dir * out * (1 - Math.cos(a)) / 2;
				b.y = home.y + drop * (1 - Math.cos(a)) / 2 + Math.sin(a) * 7;
				b.face = p < 0.5 ? dir : -dir;
				b.frame = p > 0.8 ? opts.glide || 'glide' : opts.catchFrame && p > 0.42 && p < 0.5 ? opts.catchFrame :
					Math.floor(t / 0.07) % 2 ? 'down' : 'up';
				if (p >= 0.5 && got) b.bug = null;
				if (p < 1) return false;
				b.x = home.x;
				b.y = home.y;
				b.bug = null;
				b.frame = 'perch';
				return true;
			}
		}, pose('perch', rand(0.4, 0.9)));
		if (c.def.frames.indexOf('perch_blink') >= 0) c.push(pose('perch_blink', 0.12), pose('perch', 0.4));
		c.push(faceTo(dir));
	}

	// A single hop of dx pixels (crouch, air, crouch).
	function hop(dx, frames) {
		var sx;
		frames = frames || { crouch: 'hop_crouch', air: 'hop_air', stand: 'perch' };
		return {
			start: function (c) { sx = c.x; if (dx) c.face = dx > 0 ? 1 : -1; },
			run: function (c, t) {
				if (t < 0.1) { c.frame = frames.crouch; return false; }
				if (t < 0.24) {
					var p = (t - 0.1) / 0.14;
					c.frame = frames.air;
					c.x = sx + dx * p;
					c.hopY = -Math.sin(Math.PI * p) * 3;
					return false;
				}
				c.hopY = 0;
				c.x = sx + dx;
				c.frame = t < 0.34 ? frames.crouch : frames.stand;
				return t >= 0.34;
			}
		};
	}

	// Walk (or waddle, or strut) dx pixels along the ground at speed px/s,
	// cycling through frames. Kit for ground walkers.
	function walk(dx, speed, frames, frameTime) {
		var sx, dur;
		return {
			start: function (c) {
				sx = c.x;
				dur = Math.abs(dx) / speed;
				if (dx) c.face = dx > 0 ? 1 : -1;
			},
			run: function (c, t) {
				var p = dur ? Math.min(1, t / dur) : 1;
				c.x = sx + dx * p;
				c.frame = frames[Math.floor(t / (frameTime || 0.12)) % frames.length];
				return p >= 1;
			}
		};
	}

	// The same, but a whole step at a time, so a planted foot stays put:
	// stride px with each new frame.
	function pace(dx, stride, frames, frameTime) {
		var sx, n;
		return {
			start: function (c) {
				sx = c.x;
				n = Math.max(1, Math.round(Math.abs(dx) / stride));
				if (dx) c.face = dx > 0 ? 1 : -1;
			},
			run: function (c, t) {
				var i = Math.min(n, Math.floor(t / frameTime));
				c.x = sx + dx * i / n;
				c.frame = frames[i % frames.length];
				return i >= n;
			}
		};
	}

	// Out through the doorway of the brush pile, for a critter on foot just
	// arriving in the garden: it starts inside and walks out to the right.
	// Or home into it, from the side of the doorway it's on (api.squeezeIn).
	function fromBrush(c) {
		c.x = Y.BRUSH_DOOR - c.def.w / 2;
		c.face = 1;
		c.doorway = Y.DOORWAY.right;
	}
	function intoBrush(c, doorway) {
		c.leaving = true;
		c.doorway = doorway;
	}

	// Hitch up (dy < 0) or down the trunk in little jerks. Kit for climbers.
	function climb(dy, frames, hitch) {
		var sy, n, done;
		hitch = hitch || 3;
		return {
			start: function (c) { sy = c.y; n = Math.max(1, Math.round(Math.abs(dy) / hitch)); done = 0; },
			run: function (c, t) {
				var jerks = Math.floor(t / 0.18);
				if (jerks > done) {
					done = jerks;
					c.y = sy + (dy / n) * Math.min(done, n);
				}
				c.frame = frames[(t % 0.18) < 0.06 ? 1 % frames.length : 0];
				return done >= n;
			}
		};
	}

	function leave(c) {
		c.leaving = true;
		if (c.def.leave) c.def.leave(c, api);
		else KITS[c.def.kit].leave(c);
	}

	function gone(c) {
		claim(c, null);
		c.gone = true;
	}

	// How each kind of critter gets in and out of the yard.
	var KITS = {
		flier: {
			arrive: function (c) {
				var fromLeft = chance(0.6);
				c.x = Y.view.scene * W + (fromLeft ? -20 : rand(Y.OX + 40, Y.OX + 150)); // into the scene on screen
				c.y = fromLeft ? rand(-20, 40) : -OY - 20;
				c.frame = (c.def.flight && c.def.flight.frames || ['up'])[0];
			},
			leave: function (c, fast) {
				var right = chance(0.3);
				c.push(fly(null, Y.camera() + (right ? W + 20 : -20), rand(-OY, 30), fast ? { speed: 180, frames: c.def.flight && c.def.flight.frames } : null), call(gone));
			}
		},
		walker: {
			arrive: function (c) {
				c.face = chance(0.5) ? 1 : -1;
				c.x = Y.view.scene * W + (c.face > 0 ? -20 : W + 20);
				c.y = GROUND;
			},
			leave: function (c, fast) {
				var g = c.def.gait || {};
				var cam = Y.camera(), target = c.x < cam + W / 2 ? cam - 25 : cam + W + 25;
				c.push(walk(target - c.x, (g.speed || 20) * (fast ? 3 : 1), g.frames || [c.def.frames[0]], g.frameTime), call(gone));
			}
		},
		climber: {
			arrive: function (c) { KITS.flier.arrive(c); },
			leave: function (c, fast) { KITS.flier.leave(c, fast); }
		}
	};

	// Something scared the yard (hawk, coyote, cat): everyone who scares
	// bolts, and nothing new shows up for a while.
	function flush(calmSeconds) {
		critters.forEach(scare);
		calmFor = Math.max(calmFor, calmSeconds || rand(25, 45));
	}

	// Nothing moves it: a crow, or a brown creeper trusting its camouflage.
	function stays(c) {
		return c.def.fearless || (c.def.holdStill && c.def.holdStill(c, api));
	}

	// One critter bolts (a jay barging onto the tray, say).
	function scare(c) {
		if (c.leaving || stays(c)) return;
		c.clear();
		c.frozen = 0;
		c.leaving = true;
		c.hidden = false;
		c.within = null;
		c.bug = null;
		if (c.def.onFlush) c.def.onFlush(c, api);
		if (c.def.flee) c.def.flee(c, api);
		else KITS[c.def.kit].leave(c, true);
	}

	function present() {
		return critters.filter(function (c) { return !c.gone; }).length;
	}

	function spawn(def) {
		if (packed()) {
			// a scene needs the room: whoever has been here longest flies off
			var oldest = critters.filter(function (c) {
				return !c.gone && !c.leaving && !c.mob && !c.battle && !c.chase && !c.ninja && !c.partyHat && !stays(c) && c.def !== def;
			})[0];
			if (oldest) scare(oldest);
		}
		if (def.big) {
			// after what it's doing right now
			bigOnes(homeOf(def)).forEach(function (o) { if (!o.leaving) { o.tasks = []; leave(o); } });
		}
		var c = new Critter(def);
		critters.push(c);
		return c;
	}

	// the scene a newcomer goes to
	function homeOf(def) { return def.scene != null ? def.scene : Y.view.scene; }

	// the big critters in a scene (they stick to one, c.scene)
	function bigOnes(scene) {
		return critters.filter(function (c) { return c.def.big && !c.gone && (c.def.scene != null ? c.def.scene : c.scene) === scene; });
	}

	function maxOf(def) {
		return def.when.max || DEFAULT_MAX;
	}

	// true when no more should turn up by themselves (a flock passes how many
	// places to leave for others)
	function crowded(spare) {
		return present() >= MAX_CRITTERS - (spare || 0);
	}

	// true when the yard has all the critters it can hold
	function packed() {
		return present() >= MOST_CRITTERS;
	}

	// Everyone of a kind in the yard. Residents (the cows) are always there in
	// their season: they look after themselves, and nobody calls them in.
	function membersOf(def) {
		if (def.residents) return def.residents();
		return critters.filter(function (c) { return c.def === def && !c.gone; });
	}

	function countOf(def) { return membersOf(def).length; }

	// how likely it is to be the next one in, at this time of day and year
	function arrivalWeight(def) {
		var w = def.when, t = Y.timeOfDay(), s = Y.season();
		var weight = w.byTime && w.byTime[t] != null ? w.byTime[t] : w.weight || 1;
		return w.bySeason && w.bySeason[s] != null ? weight * w.bySeason[s] : weight;
	}

	// some don't share: a def names the one it avoids, and that goes both ways.
	// A big one waits for the one before it to go
	function avoided(def) {
		if (def.big && bigOnes(homeOf(def)).length) return true;
		return critters.some(function (c) { return c.def.avoids === def.code || (def.avoids && def.avoids === c.def.code); });
	}

	// the kinds that could turn up by themselves in this season and time of day
	function visitors() {
		return Object.keys(species).map(function (k) { return species[k]; }).filter(function (def) {
			return !def.residents && loaded(def) && inSeason(def);
		});
	}

	// Seconds until the next one. With few kinds to pick from, such as on a
	// winter night, they come up to twice as often, or the yard feels empty.
	function nextGap() {
		return rand(ARRIVALS[0], ARRIVALS[1]) * Math.max(0.5, Math.min(1, visitors().length / MANY_KINDS));
	}

	// Pick who shows up next, weighted, among critters that belong in this
	// season and time of day, aren't already here in full force and pass the
	// test, if there is one.
	function pickOne(test) {
		var options = visitors().filter(function (def) {
			return countOf(def) < maxOf(def) && !avoided(def) && (!test || test(def));
		});
		if (!options.length) return null;
		var total = options.reduce(function (s, d) { return s + arrivalWeight(d); }, 0);
		var r = Math.random() * total;
		for (var i = 0; i < options.length; i++) {
			r -= arrivalWeight(options[i]);
			if (r <= 0) return options[i];
		}
		return options[options.length - 1];
	}

	// The next to turn up in its own time, unless there are enough of them. A
	// least weight leaves out the rarer ones.
	function pickArrival(least) {
		return crowded() ? null : pickOne(function (def) { return arrivalWeight(def) >= (least || 0); });
	}

	// What species and event files get to use (moves.js adds a few more).
	var api = {
		yard: Y, SPOTS: SPOTS, rand: rand, chance: chance, pick: pick,
		scenery: null, // the drawn yard, for critters that tuck behind parts of it
		// tasks to push
		pose: pose, faceTo: faceTo, call: call, wait: wait,
		fly: fly, hop: hop, walk: walk, step: pace, climb: climb,
		sally: sally, // queues a whole trip by itself
		// spots
		claim: claim, freeSpots: freeSpots, apart: apart, bigOnes: bigOnes, groupBusy: groupBusy,
		isTaken: function (name) { return !!taken[name]; },
		// coming and going
		spawn: spawn, leave: leave, gone: gone, fromBrush: fromBrush, intoBrush: intoBrush, scare: scare, flush: flush,
		// nobody new shows up for a while (events still spawn their own cast)
		calm: function (secs) { calmFor = Math.max(calmFor, secs); },
		// who's here
		critters: function () { return critters; },
		species: function (code) { return species[code] && loaded(species[code]) ? species[code] : null; },
		full: crowded, packed: packed, countOf: countOf, maxOf: maxOf,
		pictureOf: pictureOf,
		setSex: function (c, sex) {
			c.row = Math.max(0, c.def.sexes.indexOf(sex));
			c.sex = c.def.sexes[c.row];
		},
		// a speck of something: { x, y, vx, vy, color, floor, life, ... }, see drift()
		particle: function (p) { particles.push(p); }
	};
	WIB.api = api;

	// ---------------------------------------------------------- the canvas

	var canvas = document.getElementById('birdfeeder');
	var toggle = document.getElementById('birdfeeder-toggle');
	var tip = document.getElementById('birdfeeder-tip');
	var hint = document.getElementById('birdfeeder-hint');
	var viewBar = document.getElementById('birdfeeder-view');
	var noHover = window.matchMedia('(hover: none)');
	var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
	if (!canvas || !toggle || !tip) return;

	var spriteBase = canvas.getAttribute('data-sprites') || '';
	// changes with every site build, so browsers fetch fresh sprite sheets
	var spriteVersion = canvas.getAttribute('data-version') ? '?v=' + canvas.getAttribute('data-version') : '';
	// a picture from the sprites folder; then() runs once it has loaded
	WIB.art = function (file, then) {
		var img = new Image();
		if (then) img.onload = then;
		img.src = spriteBase + file + spriteVersion;
		return img;
	};
	var ctx = canvas.getContext('2d');
	var scenery = document.createElement('canvas');
	scenery.width = Y.WW; // the whole world; the camera picks the window
	scenery.height = H;
	api.scenery = scenery;
	var SCALE = 2;

	canvas.width = W;
	canvas.height = H;
	var root = canvas.closest('.wi-birds');
	var full = false; // the Full screen button
	function sizeCanvas() {
		if (full) {
			// as big as fits above the buttons, edge to edge if it can
			var bar = document.getElementById('birdfeeder-bar');
			SCALE = Math.min(root.clientWidth / W, Math.max(120, window.innerHeight - (bar ? bar.offsetHeight : 0)) / H);
			canvas.style.width = W * SCALE + 'px';
			canvas.style.height = H * SCALE + 'px';
			return;
		}
		// the stage around the canvas shrinks to fit it, so measure what holds the stage
		var host = canvas.parentNode.classList.contains('birdfeeder-stage') ? canvas.parentNode.parentNode : canvas.parentNode;
		var avail = host.clientWidth || W * SCALE;
		// whole-number scales keep pixels even; narrow phones get a fitted one
		SCALE = avail >= W ? Math.min(3, Math.floor(avail / W)) : avail / W;
		canvas.style.width = W * SCALE + 'px';
		canvas.style.height = H * SCALE + 'px';
	}
	sizeCanvas();
	window.addEventListener('resize', sizeCanvas);

	var drawnKey = '';
	function sceneryKey() { return Y.season() + Y.foliage() + Y.timeOfDay() + Y.specialDay() + Y.lateSummer(); }
	function rebuildScenery() {
		fade = null;
		drawnKey = sceneryKey();
		Y.drawScenery(scenery.getContext('2d'));
		particles = particles.filter(function (p) { return !p.leaf; });
		ambience.forEach(function (a) { if (a.reset) a.reset(); });
		updateViewButtons();
	}

	// When the clock moves the yard on, the new light comes in over a few
	// minutes, and when the yard picks another season itself, in a few seconds.
	// The season and time buttons switch at once.
	var FADE = 180, QUICK_FADE = 6; // seconds
	var fade = null;
	function startFade(secs) {
		function copyOf(cv) {
			var c = document.createElement('canvas');
			c.width = cv.width;
			c.height = cv.height;
			c.getContext('2d').drawImage(cv, 0, 0);
			return c;
		}
		function inUse() { return [scenery].concat(Object.keys(Y.layers).map(function (k) { return Y.layers[k]; })); }
		var before = inUse().map(copyOf);
		rebuildScenery();
		// the canvases in use become the blend
		fade = { t: 0, drawn: 0, secs: secs, parts: inUse().map(function (cv, i) {
			return { on: cv, before: before[i], after: copyOf(cv) };
		}) };
		blend(0);
	}
	function blend(k) {
		fade.parts.forEach(function (p) {
			var c = p.on.getContext('2d');
			c.save();
			c.globalCompositeOperation = 'copy';
			c.globalAlpha = 1 - k;
			c.drawImage(p.before, 0, 0);
			c.globalCompositeOperation = 'lighter'; // the two shares add up
			c.globalAlpha = k;
			c.drawImage(p.after, 0, 0);
			c.restore();
		});
	}
	function fadeOn(dt) {
		if (!fade) return;
		fade.t += dt;
		if (fade.t < fade.secs && fade.t - fade.drawn < Math.min(1, fade.secs / 60)) return; // once a second will do for a slow one
		fade.drawn = fade.t;
		blend(Math.min(1, fade.t / fade.secs));
		if (fade.t >= fade.secs) fade = null;
	}

	// A kind's atlas, in this hour's haze if it's in the distance.
	function pictureOf(def) {
		if (!def.haze) return def.sprite.image;
		var time = Y.timeOfDay(), sheet = def.sprite.image;
		if (def.hazyAt === time) return def.hazy;
		def.hazyAt = time;
		def.hazy = document.createElement('canvas');
		def.hazy.width = sheet.naturalWidth;
		def.hazy.height = sheet.naturalHeight;
		var g = def.hazy.getContext('2d'), bands = Y.SKY[time].bands;
		g.drawImage(sheet, 0, 0);
		g.globalCompositeOperation = 'source-atop';
		g.globalAlpha = def.haze();
		g.fillStyle = bands[bands.length - 1];
		g.fillRect(0, 0, def.hazy.width, def.hazy.height);
		return def.hazy;
	}

	function frameBox(c) {
		var w = c.def.w, h = c.def.h;
		var a = c.def.anchor[c.frame] || [w / 2, h];
		var x = Math.round(c.face > 0 ? c.x - a[0] : c.x - (w - a[0]));
		var y = Math.round(c.y - a[1] + (c.hopY || 0));
		return { x: x, y: y };
	}

	function clipTo(boxes) {
		ctx.beginPath();
		boxes.forEach(function (b) { ctx.rect(b[0], b[1], b[2], b[3]); });
		ctx.clip();
	}

	// whoever is in the brush pile's doorway fades into the dark
	function shadeDoorway(doorway) {
		var inside = doorway.shows[1], deepest = doorway.out > 0 ? inside[0] : inside[0] + inside[2] - 1;
		for (var i = 0; i < 4; i++) {
			ctx.fillStyle = 'rgba(22, 17, 15, ' + (0.8 - i * 0.2) + ')';
			ctx.fillRect(deepest + i * doorway.out, inside[1], 1, inside[3]);
		}
	}

	function drawCritter(c) {
		var def = c.def, w = def.w;
		if (!loaded(def) || c.hidden) return; // hidden: inside a nest box, say
		var i = def.frames.indexOf(c.frame), picture = pictureOf(def);
		var box = frameBox(c);
		// a wader's feet are under the water
		var h = def.waterline ? Math.max(1, Math.min(def.h, def.waterline - box.y)) : def.h;
		if (c.bug) {
			ctx.fillStyle = '#1a1814';
			ctx.fillRect(Math.round(c.bug.x), Math.round(c.bug.y + Math.sin(performance.now() / 90) * 1.5), 1, 1);
		}
		if (def.drawUnder) def.drawUnder(ctx, c, box, api);
		ctx.save();
		if (c.doorway) clipTo(c.doorway.shows); // the rest of it is in the brush pile
		if (c.within) clipTo(c.within);
		if (c.upright) {
			var a = def.anchor[c.frame];
			ctx.translate(Math.round(c.x), Math.round(c.y));
			ctx.rotate(-Math.PI / 2);
			ctx.scale(c.face, 1);
			ctx.drawImage(picture, i * w, c.row * def.h, w, h, -a[0], -a[1], w, h);
		} else if (c.face < 0) {
			ctx.translate(box.x + w, box.y);
			ctx.scale(-1, 1);
			ctx.drawImage(picture, i * w, c.row * def.h, w, h, 0, 0, w, h);
		} else {
			ctx.drawImage(picture, i * w, c.row * def.h, w, h, box.x, box.y, w, h);
		}
		ctx.restore();
		if (c.doorway) shadeDoorway(c.doorway);
		if (def.brim && WIB.hats) WIB.hats.draw(ctx, c, box);
		if (def.drawExtra) def.drawExtra(ctx, c, box, api);
	}

	// a piece of the scenery again, over whatever is behind it
	function drawLayer(layer, cam) {
		if (layer) ctx.drawImage(layer, cam, 0, W, H, cam, -OY, W, H);
	}

	// An event's own drawing. Kept to itself: a see-through sparkle left behind
	// would make the oak see-through too, and Santa fly in front of it.
	function drawEvent(a) {
		ctx.save();
		a.def.draw(ctx, a.state, api);
		ctx.restore();
	}

	// a prop that changes while you watch: the cell with the look it has now
	function drawProp(p, look) {
		if (Y.layers.props) ctx.drawImage(Y.layers.props, (p.from || 0) + look * p.w, p.y, p.w, p.h, p.x, p.y - OY, p.w, p.h);
	}

	// walking on the lawn where the garden bed's plants stand in front
	function behindBed(c) { return c.y === GROUND && !c.spot && Math.max(c.x, c.tail || 0) > W + Y.BED_X - Math.max(6, c.def.w / 2 - 6); }
	// on the lawn, or just off it in a bound, back of the pond's cattails; not
	// on the pond's rim, where they would hide a drinking bird's head
	function behindReeds(c) { return !(c.spot && SPOTS[c.spot].pond) && c.y > GROUND - 12 && c.y < GROUND + 14 && c.x > W && c.x < W + 70; }
	function behind(c) { return behindBed(c) || behindReeds(c); }

	function isDistant(c) { return !!c.def.distant; }

	var showSpots = false;

	function draw() {
		if (!drawnKey) return; // no yard yet
		var cam = Y.camera();
		ctx.clearRect(0, 0, W, H);
		ctx.drawImage(scenery, cam, 0, W, H, 0, 0, W, H);
		ctx.save();
		ctx.translate(-cam, OY);
		// in the distance, behind everything in the yard
		ambience.forEach(function (a) { if (a.far) a.far(ctx); });
		critters.filter(isDistant).forEach(drawCritter);
		drawLayer(Y.layers.yard, cam);
		// others on their way somewhere, like crows, pass behind the oak
		var far = activeEvents.filter(function (a) { return a.def.draw && a.def.behindOak; });
		if (far.length) {
			far.forEach(drawEvent);
			drawLayer(Y.layers.oak, cam);
		}
		if (Y.SNOWMAN.nose) drawLayer(Y.layers.nose, cam);
		drawProp(Y.nest, Y.nest.look);
		drawProp(Y.orange, Y.orange.look);
		ambience.forEach(function (a) { if (a.under) a.under(ctx); });
		activeEvents.forEach(function (a) { if (a.def.draw && !a.def.behindOak) drawEvent(a); });
		for (var i = 0; i < particles.length; i++) {
			var p = particles[i];
			ctx.globalAlpha = p.steam ? Math.max(0, Math.min(1, p.life / 1.5)) * 0.8 :
				p.smoke ? Math.max(0, p.life / p.span) * 0.75 : 1;
			ctx.fillStyle = p.color;
			ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w || 1, p.h || 1);
			ctx.globalAlpha = 1;
		}
		// lower on screen = closer = drawn last
		var order = critters.filter(function (c) { return !isDistant(c); }).sort(function (a, b) { return (a.def.layer || 0) - (b.def.layer || 0) || a.y - b.y; });
		order.filter(behind).forEach(drawCritter);
		drawLayer(Y.layers.bed, cam);
		drawProp(Y.stem, Y.stem.bend);
		drawLayer(Y.layers.reeds, cam);
		order.filter(function (c) { return !behind(c); }).forEach(drawCritter);
		ambience.forEach(function (a) { if (a.over) a.over(ctx); });
		if (showSpots) {
			Object.keys(SPOTS).forEach(function (k) {
				ctx.fillStyle = taken[k] ? '#e0245e' : '#17bf63';
				ctx.fillRect(SPOTS[k].x - 1, SPOTS[k].y - 1, 3, 3);
			});
		}
		ctx.restore();
	}

	// -------------------------------------------------------------- the loop

	var running = false;
	var last = 0;
	var nextArrival = 1.5;
	var sinceClock = 0, clockAt = Date.now();
	var speed = 1; // the Speed button can fast-forward

	function update(dt) {
		watchClock(dt);
		fadeOn(dt);
		newcomers(dt);
		keepCompany(dt);
		runEvents(dt);
		critters.forEach(function (c) { c.update(dt); });
		critters = critters.filter(function (c) { return !c.gone; });
		ambience.forEach(function (a) { if (a.update) a.update(dt, api); });
		shed(dt);
		particles.forEach(function (p) { drift(p, dt); });
		particles = particles.filter(function (p) { return p.life > 0; });
	}

	// The yard follows Madison's clock: twice a minute, see if the light or the
	// season has changed.
	function watchClock(dt) {
		sinceClock += dt;
		if (sinceClock <= 30) return;
		sinceClock = 0;
		// after a long sleep (a hidden tab, scrolled away) just catch up
		var slept = Date.now() - clockAt > 90000;
		clockAt = Date.now();
		if (sceneryKey() === drawnKey) return;
		if (slept) rebuildScenery();
		else startFade(FADE);
	}

	// critters that turn up by themselves
	function newcomers(dt) {
		calmFor = Math.max(0, calmFor - dt);
		nextArrival -= dt;
		if (present() < 2) nextArrival = Math.min(nextArrival, 12); // don't leave the yard empty for long
		if (nextArrival > 0 || calmFor) return;
		var def = pickArrival();
		if (def) spawn(def);
		nextArrival = nextGap();
	}

	// There is always a bird on screen, or one within ten seconds. With none in
	// sight, or only birds on their way out, another is called in, however many
	// critters are about elsewhere. After a scare it takes a little longer. When
	// one goes where it can't be seen, the next is called soon after.
	var LONELY = 3, SCARED = 6.5, AGAIN = 2.5; // seconds
	var alone = 0, askedAt = 0;
	function keepCompany(dt) {
		if (critters.some(inSight)) { alone = askedAt = 0; return; }
		alone += dt;
		if (askedAt ? alone < askedAt + AGAIN : alone < (calmFor ? SCARED : LONELY)) return;
		askedAt = alone;
		var here = Y.view.scene;
		var def = pickOne(function (d) {
			var at = d.scene != null ? d.scene : d.haunts;
			return d.bird !== false && !d.distant && (at == null || at === here);
		});
		if (def) spawn(def);
		else comeOver(here);
	}

	// a bird on screen that isn't about to leave
	function inSight(c) {
		var x = c.x - Y.view.scene * W;
		return c.def.bird !== false && !c.def.distant && !c.gone && !c.leaving && !c.hidden && c.frame !== 'hole' && x > 4 && x < W - 4 && c.y > 4 - OY;
	}

	// All who are out tonight are here already, in the other scene: one of
	// those sitting in the oak flies over.
	function comeOver(here) {
		function away(name) { return name && Y.onTree(SPOTS[name]) && Y.sceneOf(SPOTS[name].x) !== here; }
		var c = critters.filter(function (o) { return o.def.bird !== false && !o.gone && !o.leaving && !o.def.broad && !o.mob && !o.quarry && !o.answer && away(o.spot); })[0];
		var seats = freeSpots(function (p, name) { return Y.onTree(p) && !away(name) && (!c || apart(c, p)); });
		if (!c || !seats.length) return;
		c.clear();
		c.push(fly(pick(seats)));
	}

	function runEvents(dt) {
		var solo = activeEvents.some(function (a) { return a.def.solo; });
		events.forEach(function (ev) {
			if (!inSeason(ev) || isOn(ev) || solo) return;
			ev.wait -= dt;
			if (ev.wait > 0 || (ev.solo && activeEvents.length)) return;
			if (ev.solo && ev.scene !== Y.view.scene) {
				if (!wandered) return; // somebody is looking at the other one
				setScene(ev.scene, 2000);
			}
			startEvent(ev);
		});
		activeEvents.forEach(function (a) { a.done = a.def.update(a.state, dt, api); });
		activeEvents = activeEvents.filter(function (a) { return !a.done; });
	}

	// Leaves off the oak in fall; in winter, steam off the heated bath and wood
	// smoke from the house's chimney, drifting off on the breeze.
	function shed(dt) {
		if (Math.random() < Y.leafFallRate() * dt) {
			var cl = pick(Y.CROWN.concat(Y.TWIG_TUFTS));
			particles.push({
				x: Y.OX + cl[0] + rand(-cl[2], cl[2]) * 0.7, y: cl[1] + rand(-cl[2], cl[2]) * 0.5,
				vx: rand(-3, 3), vy: rand(7, 11), leaf: true, w: 2, t: rand(0, 6),
				color: pick(Y.FOLIAGE[Y.foliage()].colors), floor: GROUND - 1 - Math.floor(rand(0, 3)), life: 40
			});
		}
		if (!Y.isWinter()) return;
		if (Math.random() < 2 * dt) {
			particles.push({
				x: Y.BATH_X + rand(-14, 14), y: Y.BATH_RIM - 1, vx: rand(-2, 2), vy: -rand(3, 6), steam: true,
				t: rand(0, 6), color: '#ffffff', life: rand(2, 3.2)
			});
		}
		if (Math.random() < 3 * dt) {
			var span = rand(3.5, 5.5);
			particles.push({
				x: Y.CHIMNEY[0] + rand(-1, 1), y: Y.CHIMNEY[1], vx: rand(2, 4), vy: -rand(2.5, 4), smoke: true,
				t: rand(0, 6), color: { night: '#56607a', dusk: '#d4c6cf', dawn: '#e2d4d8' }[Y.timeOfDay()] || '#e9ecf1',
				life: span, span: span, w: 1, h: 1
			});
		}
	}

	// One particle's next bit of its way: smoke, steam and leaves have ways of
	// their own, anything else just falls.
	function drift(p, dt) {
		p.life -= dt;
		if (p.smoke) {
			// rises, spreads into a wider puff and fades away
			p.t += dt;
			p.x += (p.vx + Math.sin(p.t * 1.3) * 1.5) * dt;
			p.y += p.vy * dt;
			p.vy *= 1 - 0.15 * dt;
			var age = 1 - p.life / p.span;
			p.w = age < 0.25 ? 2 : age < 0.6 ? 3 : 4;
			p.h = age < 0.25 ? 1 : 2;
		} else if (p.steam) {
			p.t += dt;
			p.x += (p.vx + Math.sin(p.t * 1.7) * 3) * dt;
			p.y += p.vy * dt;
		} else if (p.leaf) {
			// flutter side to side on the way down, then rest on the grass
			if (p.y < p.floor) {
				p.t += dt;
				p.x += (p.vx + Math.sin(p.t * 2.2) * 10) * dt;
				p.w = Math.sin(p.t * 2.2) > 0.6 ? 1 : 2;
			}
			p.y = Math.min(p.floor, p.y + p.vy * dt);
		} else {
			p.vy += 60 * dt;
			p.x += p.vx * dt;
			p.y = Math.min(p.floor, p.y + p.vy * dt);
		}
	}

	function isOn(ev) { return activeEvents.some(function (a) { return a.def === ev; }); }

	function startEvent(ev) {
		ev.wait = rand(ev.every[0], ev.every[1]); // from when this one is over, also if a button started it
		activeEvents.push({ def: ev, state: ev.start(api) || {}, done: false });
	}

	// Scrolled out of view, the yard holds still instead of drawing frames
	// nobody can see (hidden tabs already stop animation frames).
	var onScreen = true;
	if (window.IntersectionObserver) {
		new IntersectionObserver(function (entries) { onScreen = entries[entries.length - 1].isIntersecting; }).observe(canvas);
	}

	var nextFrame = 0;
	function loop(now) {
		if (!onScreen) {
			last = now;
			nextFrame = requestAnimationFrame(loop);
			return;
		}
		var dt = Math.min(0.1, (now - last) / 1000 || 0);
		last = now;
		wander(dt);
		moveOn(dt);
		// big jumps are split up so fast-forward doesn't skip past landings
		for (var left = dt * speed; left > 0; left -= 0.05) update(Math.min(0.05, left));
		draw();
		checkTip();
		nextFrame = requestAnimationFrame(loop);
	}

	// Left alone, the yard now and then drifts over to its other scene.
	var IDLE = 90, WANDER = [60, 120]; // seconds
	var wanderIn = IDLE, wandered = false, mouseAt = ''; // wandered: since anybody last touched it
	['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(function (type) {
		window.addEventListener(type, function (e) {
			if (type === 'pointermove') { // browsers also send these when the page moves under a resting mouse
				var at = e.screenX + ',' + e.screenY;
				if (at === mouseAt) return;
				mouseAt = at;
			}
			wanderIn = IDLE;
			wandered = false;
		}, { passive: true });
	});
	function wander(dt) {
		wanderIn -= dt;
		if (wanderIn > 0 || activeEvents.length || (WIB.list && !full && WIB.list.cardOpen())) return;
		wanderIn = rand(WANDER[0], WANDER[1]);
		wandered = true;
		setScene((Y.view.scene + 1) % Y.SCENES.length, 2000);
	}

	// It opens on the season and time it is in Madison (or the ones picked with
	// the buttons), and every five minutes moves on to others, picked at random.
	// Not in the middle of an event, or while somebody is reading a card.
	var MOVE_ON = 300; // seconds
	var moveOnIn = MOVE_ON;
	function moveOn(dt) {
		moveOnIn -= dt;
		var reading = WIB.list && !full && WIB.list.cardOpen() && wanderIn > IDLE - 30; // a touch in the last half minute
		if (moveOnIn > 0 || activeEvents.length || reading) return;
		var others = [], s = Y.season(), t = Y.timeOfDay();
		['spring', 'summer', 'fall', 'winter'].forEach(function (season) {
			['dawn', 'day', 'dusk', 'night'].forEach(function (time) {
				if (season !== s || time !== t) others.push([season, time]);
			});
		});
		var next = pick(others);
		setView(next[0], next[1], QUICK_FADE);
	}

	// The page opens on a yard with a few critters already going about their
	// day: run the first minute or so before anyone is looking.
	var livedIn = false;
	function settleIn() {
		livedIn = true;
		var want = Math.round(rand(2, 3)), next = 0;
		function settled() {
			return critters.filter(function (c) { return !c.leaving && !c.hidden && c.x > Y.camera() + 10 && c.x < Y.camera() + W - 10; }).length;
		}
		for (var t = 0; t < 120 && !(t > 25 && settled() >= want && critters.some(inSight)); t += 0.05) {
			next -= 0.05;
			if (next <= 0 && present() < want + 1) {
				var def = pickArrival(0.5);
				if (def) spawn(def);
				next = 8;
			}
			if (t > 25) keepCompany(0.05);
			critters.forEach(function (c) { c.update(0.05); });
			critters = critters.filter(function (c) { return !c.gone; });
		}
		particles = [];
		nextArrival = nextGap();
	}

	function stillLife() {
		// For reduced motion: a still picture with whoever belongs here now.
		if (fade) rebuildScenery(); // not one halfway to its new light
		critters = [];
		particles = [];
		taken = {};
		activeEvents = []; // a scene cut short: its cast just went
		calmFor = 0;
		Y.stem.bend = Y.orange.look = 0;
		Y.nest.look = 2;
		Object.keys(species).forEach(function (k) {
			var def = species[k];
			if (def.still && loaded(def) && inSeason(def)) critters = critters.concat(def.still(api, function () { return new Critter(def); }));
		});
		// too many for one scene: keep the ones most likely to be around
		critters.sort(function (a, b) { return arrivalWeight(b.def) - arrivalWeight(a.def); });
		var shown = [0, 0];
		critters = critters.filter(function (c) { return ++shown[Y.sceneOf(c.x)] <= MOST_CRITTERS; });
		// a scene without a bird gets one off the other one's lawn
		var birds = critters.filter(function (c) { return c.def.bird !== false; });
		Y.FEED.forEach(function (lawn, scene) {
			if (birds.some(function (c) { return Y.sceneOf(c.x) === scene; })) return;
			var c = birds.filter(function (b) { return b.y === GROUND; })[0];
			if (c) c.x = Math.round((lawn[0] + lawn[1]) / 2);
		});
		draw();
	}

	// The yard is drawn and every sprite sheet has loaded (or failed and been dropped).
	function ready() {
		return !!drawnKey && Object.keys(species).every(function (k) { return species[k].sprite.loaded || species[k].sprite.failed; });
	}

	function loaded(def) { return def.sprite.loaded; }

	// The pixels of one frame of a kind's atlas, four numbers each, to tell the
	// drawing from the see-through part around it. Read when somebody asks, on one
	// small canvas: a copy of every atlas takes megabytes.
	var scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	function framePixels(def, frame, row) {
		var w = def.w, h = def.h;
		scratch.canvas.width = w; // this clears it, too
		scratch.canvas.height = h;
		scratch.drawImage(def.sprite.image, def.frames.indexOf(frame) * w, row * h, w, h, 0, 0, w, h);
		return scratch.getImageData(0, 0, w, h).data;
	}

	function start() {
		if (running || !ready()) return;
		running = true;
		last = performance.now();
		nextFrame = requestAnimationFrame(loop);
	}

	function stop() {
		running = false;
		cancelAnimationFrame(nextFrame); // or a quick Pause and Play would run two loops
	}

	// ----------------------------------------------------- hover and click

	function toYard(clientX, clientY) {
		var r = canvas.getBoundingClientRect();
		return { x: (clientX - r.left) / r.width * W + Y.camera(), y: (clientY - r.top) / r.height * H - OY, r: r };
	}

	function within(boxes, x, y) {
		return boxes.some(function (b) { return x >= b[0] && x < b[0] + b[2] && y >= b[1] && y < b[1] + b[3]; });
	}

	function critterAt(clientX, clientY) {
		var p = toYard(clientX, clientY);
		if (clientX < p.r.left || clientX >= p.r.right || clientY < p.r.top || clientY >= p.r.bottom) return null;
		var x = Math.floor(p.x), y = Math.floor(p.y);
		var residents = Object.keys(species).filter(function (k) { return species[k].residents; }).map(function (k) { return species[k].residents(); });
		var order = critters.concat.apply(critters, residents).sort(function (a, b) { return (b.def.layer || 0) - (a.def.layer || 0) || b.y - a.y; });
		for (var i = 0; i < order.length; i++) {
			var c = order[i], w = c.def.w, h = c.def.h;
			if (!loaded(c.def) || c.hidden || (c.doorway && !within(c.doorway.shows, x, y))) continue;
			var s = inFrame(c, x, y);
			if (s.x < 0 || s.y < 0 || s.x >= w || s.y >= h) continue;
			if (framePixels(c.def, c.frame, c.row)[(s.y * w + s.x) * 4 + 3]) return c;
		}
		return null;
	}

	// which pixel of a critter's frame is at x, y in the yard (see drawCritter)
	function inFrame(c, x, y) {
		if (c.upright) {
			var a = c.def.anchor[c.frame], up = Math.round(c.y) - y; // how far up it
			return { x: a[0] + (c.face > 0 ? up - 1 : -up), y: a[1] + x - Math.round(c.x) };
		}
		var box = frameBox(c), dx = x - box.x;
		return { x: c.face > 0 ? dx : c.def.w - 1 - dx, y: y - box.y };
	}

	// how far the middle of a critter's frame is from p (in the yard)
	function distance(c, p) {
		var w = c.def.w, h = c.def.h, box = frameBox(c), x = box.x + w / 2, y = box.y + h / 2;
		if (c.upright) {
			var a = c.def.anchor[c.frame];
			x = c.x + h / 2 - a[1];
			y = c.y - c.face * (w / 2 - a[0]);
		}
		return Math.sqrt((x - p.x) * (x - p.x) + (y - p.y) * (y - p.y));
	}

	function critterNear(clientX, clientY, reach) {
		var p = toYard(clientX, clientY);
		var best = null, bestD = reach;
		critters.forEach(function (c) {
			var d = c.hidden || !loaded(c.def) ? Infinity : distance(c, p);
			if (d < bestD) { best = c; bestD = d; }
		});
		return best;
	}

	// the name of the plant or other part of the yard there (things.js)
	function thingUnder(clientX, clientY) {
		var p = toYard(clientX, clientY);
		return WIB.thingAt ? WIB.thingAt(Math.floor(p.x), Math.floor(p.y)) : null;
	}

	// The name tag of what's under the pointer, or tapped: a critter, or a
	// thing in the yard.
	var hovered = null, thing = null;
	var pointedAt = null; // where the pointer was, on the page
	function showTip(critter, name, e, left, top) {
		hovered = critter;
		thing = critter ? null : name;
		pointedAt = { x: e.clientX, y: e.clientY };
		tip.textContent = critter ? critter.def.name + (critter.def.note ? ' \u00b7 ' + critter.def.note : '') : name;
		tip.hidden = false;
		tip.style.left = Math.max(4, Math.min(window.innerWidth - tip.offsetWidth - 4, left)) + 'px';
		tip.style.top = top + 'px';
	}
	function hideTip() {
		hovered = thing = null;
		tip.hidden = true;
		canvas.style.cursor = '';
	}
	// The tag goes when its critter does, or when the yard changes or slides to
	// the other scene, even if the pointer rests.
	function checkTip() {
		if (thing && thingUnder(pointedAt.x, pointedAt.y) !== thing) hideTip();
		if (!hovered) return;
		var far = distance(hovered, toYard(pointedAt.x, pointedAt.y)) > Math.max(hovered.def.w, hovered.def.h);
		if (hovered.gone || hovered.hidden || far) hideTip();
	}

	var lastPointer = 'mouse';
	var tipTimer = 0;
	canvas.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType; });
	canvas.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') lastPointer = 'mouse'; });

	// Swipe sideways on a touch screen to go to the other scene (up and down
	// still scrolls the page: see touch-action in the stylesheet).
	var swipeFrom = null, swiped = false;
	canvas.addEventListener('pointerdown', function (e) {
		swiped = false;
		swipeFrom = e.pointerType === 'mouse' || !e.isPrimary ? null : { x: e.clientX, y: e.clientY };
	});
	canvas.addEventListener('pointerup', function (e) {
		if (!swipeFrom || !e.isPrimary) return;
		var dx = e.clientX - swipeFrom.x, dy = e.clientY - swipeFrom.y;
		swipeFrom = null;
		if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
		swiped = true; // not a tap on a critter
		setScene(Y.view.scene + (dx < 0 ? 1 : -1));
	});
	canvas.addEventListener('pointercancel', function () { swipeFrom = null; });

	canvas.addEventListener('mousemove', function (e) {
		if (lastPointer === 'touch' || lastPointer === 'pen') return; // taps are handled on click
		var c = critterAt(e.clientX, e.clientY), name = c ? null : thingUnder(e.clientX, e.clientY);
		if (!c && !name) { hideTip(); return; }
		showTip(c, name, e, e.clientX + 14, e.clientY - 28);
		canvas.style.cursor = c ? 'pointer' : '';
	});

	canvas.addEventListener('mouseleave', function () {
		if (lastPointer === 'touch' || lastPointer === 'pen') return;
		hideTip();
	});

	// Clicking a critter opens its card in the list. Full screen hides the
	// list, so there it opens iNaturalist.
	function visit(def) {
		if (WIB.list && !full) WIB.list.show(def);
		else window.open(def.url, '_blank', 'noopener');
	}

	// On touch screens there is no hover, so the first tap names the critter
	// and a second tap on the same one opens its card.
	canvas.addEventListener('click', function (e) {
		if (swiped) { swiped = false; return; }
		var c = critterAt(e.clientX, e.clientY);
		if (lastPointer !== 'touch' && lastPointer !== 'pen') {
			if (c) visit(c.def);
			return;
		}
		clearTimeout(tipTimer);
		if (!c) c = critterNear(e.clientX, e.clientY, 14); // fingers are bigger than chickadees
		if (c && c === hovered) {
			hideTip();
			visit(c.def);
			return;
		}
		var name = c ? null : thingUnder(e.clientX, e.clientY);
		if (!c && !name) { hideTip(); return; }
		showTip(c, name, e, e.clientX - 60, e.clientY - 40);
		tipTimer = setTimeout(hideTip, 3000);
	});

	// ------------------------------------------------------------ on and off

	function playing() {
		try { return localStorage.getItem(STORAGE_KEY) !== 'off'; } catch (err) { return true; }
	}

	// Where the changing buttons' pictures are in assets/birds/buttons.png;
	// wi-birds.md has the others.
	var ICONS = { pause: 11, play: 12, speed: { 1: 13, 4: 14, 10: 15 }, full: 16, exit: 17 };

	// Gives a button another picture and name. The word under it can be shorter.
	function relabel(btn, icon, name, word) {
		btn.querySelector('.birdfeeder-icon').style.setProperty('--icon', icon);
		btn.querySelector('.birdfeeder-name').textContent = word || name;
		btn.setAttribute('aria-label', name);
		btn.title = name;
	}

	function apply() {
		toggle.hidden = reducedMotion.matches;
		if (speedBtn) speedBtn.hidden = reducedMotion.matches;
		if (panel) panel.hidden = reducedMotion.matches;
		if (playing()) relabel(toggle, ICONS.pause, 'Pause');
		else relabel(toggle, ICONS.play, 'Play');
		updateHint();
		updateList();
		if (reducedMotion.matches) { stop(); stillLife(); return; }
		if (!livedIn && ready()) settleIn();
		if (playing()) start(); else { stop(); draw(); }
	}

	function updateHint() {
		if (!hint) return;
		var anyone = Object.keys(species).some(function (k) { return inSeason(species[k]); });
		if (!anyone) hint.textContent = 'Everyone is asleep for the night. Try Day to see them.';
		else if (noHover.matches) hint.textContent = 'Tap a critter or a plant for its name. Tap a critter again for its card.';
		else hint.textContent = 'Hover a critter or a plant for its name. Click a critter for its card.';
	}

	// ------------------------------------------------- season and time buttons

	// The list waits for the last sprite sheet, so it's built once.
	function updateList() {
		if (WIB.list && ready()) WIB.list.update();
	}

	function updateViewButtons() {
		updateHint();
		updateList();
		if (!viewBar) return;
		var s = Y.season(), t = Y.timeOfDay();
		Array.prototype.forEach.call(viewBar.querySelectorAll('button'), function (btn) {
			var on = btn.hasAttribute('data-scene') ? +btn.getAttribute('data-scene') === Y.view.scene
				: btn.hasAttribute('data-season') ? btn.getAttribute('data-season') === s
				: btn.hasAttribute('data-time') ? btn.getAttribute('data-time') === t
				: !Y.view.season && !Y.view.time;
			btn.setAttribute('aria-pressed', on ? 'true' : 'false');
		});
	}

	function setView(seasonName, timeName, fadeSecs) {
		Y.view.season = seasonName;
		Y.view.time = timeName;
		moveOnIn = MOVE_ON;
		nextArrival = Math.min(nextArrival, critters.length ? 5 : 1); // someone to see soon
		if (fadeSecs && running) startFade(fadeSecs);
		else rebuildScenery();
		if (reducedMotion.matches) stillLife();
		else if (!running) draw();
	}

	// ---------------------------------------------------- moving between scenes

	var prevBtn = document.getElementById('birdfeeder-prev');
	var nextBtn = document.getElementById('birdfeeder-next');
	var dots = document.getElementById('birdfeeder-dots');
	var slide = null;
	function updateSceneControls() {
		var n = Y.SCENES.length, at = Y.view.scene;
		if (prevBtn) { prevBtn.hidden = at <= 0; prevBtn.setAttribute('aria-label', at > 0 ? 'Go to ' + Y.SCENES[at - 1] : ''); }
		if (nextBtn) { nextBtn.hidden = at >= n - 1; nextBtn.setAttribute('aria-label', at < n - 1 ? 'Go to ' + Y.SCENES[at + 1] : ''); }
		if (dots) {
			Array.prototype.forEach.call(dots.querySelectorAll('button'), function (d, i) {
				d.setAttribute('aria-current', i === at ? 'true' : 'false');
			});
		}
		updateViewButtons();
	}
	// slide the camera over (eased, 300 ms unless told), or jump with reduced motion
	function setScene(n, ms) {
		n = Math.max(0, Math.min(Y.SCENES.length - 1, n));
		Y.view.scene = n;
		var to = n * W, from = Y.view.camera;
		updateSceneControls();
		if (reducedMotion.matches || from === to) {
			Y.view.camera = to;
			if (reducedMotion.matches) stillLife();
			else draw();
			return;
		}
		var t0 = performance.now(), me = slide = {};
		(function tick(now) {
			if (slide !== me) return;
			var k = Math.min(1, (now - t0) / (ms || 300));
			Y.view.camera = Math.round(from + (to - from) * easeInOut(k));
			if (!running) draw();
			if (k < 1) requestAnimationFrame(tick);
		})(t0);
	}
	if (prevBtn) prevBtn.addEventListener('click', function () { setScene(Y.view.scene - 1); });
	if (nextBtn) nextBtn.addEventListener('click', function () { setScene(Y.view.scene + 1); });
	if (dots) {
		dots.addEventListener('click', function (e) {
			var d = e.target.closest ? e.target.closest('button') : null;
			if (d) setScene(+d.getAttribute('data-scene'));
		});
	}

	if (viewBar) {
		viewBar.hidden = false;
		viewBar.addEventListener('click', function (e) {
			var btn = e.target.closest ? e.target.closest('button') : null;
			if (!btn) return;
			if (btn.hasAttribute('data-scene')) setScene(+btn.getAttribute('data-scene'));
			else if (btn.hasAttribute('data-season')) setView(btn.getAttribute('data-season'), Y.view.time);
			else if (btn.hasAttribute('data-time')) setView(Y.view.season, btn.getAttribute('data-time'));
			else setView(null, null);
		});
	}

	// ------------------------------------------------------- full screen

	// The yard and its buttons fill the window; where the browser allows it
	// (not on iPhones) the window fills the screen too.
	var fullBtn = document.getElementById('birdfeeder-full');
	function setFull(on) {
		if (full === on) return;
		full = on;
		root.classList.toggle('birdfeeder-full', on);
		document.documentElement.classList.toggle('birdfeeder-noscroll', on);
		if (on) relabel(fullBtn, ICONS.exit, 'Exit full screen', 'Exit');
		else relabel(fullBtn, ICONS.full, 'Full screen');
		sizeCanvas();
	}
	if (fullBtn && root) {
		fullBtn.hidden = false;
		fullBtn.addEventListener('click', function () {
			var on = !full;
			setFull(on);
			if (on && root.requestFullscreen) {
				var asked = root.requestFullscreen();
				if (asked && asked.catch) asked.catch(function () { /* filling the window will do */ });
			} else if (!on && document.fullscreenElement) document.exitFullscreen();
		});
		document.addEventListener('fullscreenchange', function () {
			if (!document.fullscreenElement) setFull(false);
			else sizeCanvas();
		});
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape' && full && !document.fullscreenElement) setFull(false);
		});
	}

	toggle.addEventListener('click', function () {
		try { localStorage.setItem(STORAGE_KEY, playing() ? 'off' : 'on'); } catch (err) { /* private mode */ }
		apply();
	});

	function listen(mq, fn) {
		if (mq.addEventListener) mq.addEventListener('change', fn);
		else if (mq.addListener) mq.addListener(fn);
	}

	// ------------------------------------------------------ speed button

	var speedBtn = document.getElementById('birdfeeder-speed');
	if (speedBtn) {
		speedBtn.hidden = false;
		speedBtn.addEventListener('click', function () {
			speed = speed === 1 ? 4 : speed === 4 ? 10 : 1;
			relabel(speedBtn, ICONS.speed[speed], 'Speed ' + speed + 'x', speed + 'x');
		});
	}

	// ------------------------------------------------- what list.js gets to use

	WIB.engine = {
		species: species, events: events, reducedMotion: reducedMotion,
		loaded: loaded, fits: fits, inSeason: inSeason, weight: arrivalWeight, countOf: countOf, maxOf: maxOf,
		sceneryKey: sceneryKey, frameBox: frameBox, framePixels: framePixels, setScene: setScene, setView: setView,
		packed: packed, relabel: relabel,
		speed: function () { return speed; },
		hovered: function () { return hovered && hovered.def; },
		redraw: function () { if (!running) draw(); },
		membersOf: membersOf,
		isFull: function () { return full; },
		callIn: function (def) {
			if (def.residents) return;
			if (def.scene != null && def.scene !== Y.view.scene) setScene(def.scene);
			spawn(def).summoned = true;
		},
		play: function (ev) {
			if (ev.scene != null && ev.scene !== Y.view.scene) setScene(ev.scene);
			goWhen(ev.when);
			if (fade) rebuildScenery(); // a shooting star wants its dark sky now
			if (ev.sound && WIB.sound) WIB.sound.invited();
			if (!isOn(ev)) startEvent(ev);
		},
		goWhen: goWhen
	};

	// Show a season and time when w fits, as close to the current view as we can.
	function goWhen(w) {
		var s = Y.season(), t = Y.timeOfDay();
		if (fits(w, s, t)) return;
		var ss = w.seasons && w.seasons.indexOf(s) < 0 ? w.seasons[0] : s;
		var tt = w.times && w.times.indexOf(t) < 0 ? w.times[0] : t;
		setView(ss === s ? Y.view.season : ss, tt === t ? Y.view.time : tt);
	}

	// ------------------------------------------------------------ debug panel
	// Add ?debug to the page URL for the spot markers and a list of who's where.

	var panel = null;

	function debugPanel() {
		panel = document.createElement('div');
		panel.className = 'birdfeeder-panel';
		var spots = panel.appendChild(document.createElement('button'));
		spots.type = 'button';
		spots.textContent = 'Spots';
		spots.title = 'Show the spots critters can use';
		spots.addEventListener('click', function () { showSpots = !showSpots; draw(); });
		var info = panel.appendChild(document.createElement('span'));
		setInterval(function () {
			info.textContent = critters.length + ' here: ' + critters.map(function (c) {
				return c.def.code + (c.spot ? '@' + c.spot : '');
			}).join(', ');
		}, 500);
		var after = document.getElementById('birdfeeder-controls') || canvas;
		after.parentNode.insertBefore(panel, after.nextSibling);
	}

	// ---------------------------------------------------------------- start

	function boot() {
		// Some parts of the yard are drawn from pictures. They are small and mostly
		// here at once, so the yard waits for them (or for their failing) rather
		// than be drawn twice. On a slow connection it shows without them first.
		var pictures = {
			garden: 'garden.png', brush: 'brushpile.png', stem: 'deju-stem.png',
			nest: 'baor-nest.png', treats: 'baor-treats.png', crabapple: 'cedw-crabapple.png'
		};
		var waiting = Object.keys(pictures).length;
		var tooLong = setTimeout(showYard, 300);
		function showYard() {
			rebuildScenery();
			if (running) return;
			if (ready()) apply(); // the critters were here before the yard
			else draw();
		}
		function arrived() {
			if (--waiting) return;
			clearTimeout(tooLong);
			showYard();
		}
		Object.keys(pictures).forEach(function (k) {
			Y.art[k] = WIB.art(pictures[k], arrived);
			Y.art[k].onerror = arrived;
		});
		updateSceneControls();
		listen(noHover, apply);
		listen(reducedMotion, apply);
		setInterval(function () { // the still picture keeps up too
			if (!reducedMotion.matches) return;
			moveOn(60);
			if (sceneryKey() === drawnKey) return;
			rebuildScenery();
			stillLife();
		}, 60000);
		if (/[?&]debug\b/.test(location.search)) debugPanel();
		var codes = Object.keys(species);
		codes.forEach(function (k) {
			var def = species[k];
			def.sprite.image.onload = function () {
				def.sprite.loaded = true;
				if (ready()) apply();
			};
			def.sprite.image.onerror = function () {
				def.sprite.failed = true; // leave this species out rather than stall the yard
				if (ready()) apply();
			};
			def.sprite.image.src = spriteBase + def.sheet + spriteVersion;
		});
		if (!codes.length) apply();
	}

	// Species and event files load after this one (deferred scripts all run
	// before DOMContentLoaded), so wait for it. readyState is already
	// 'interactive' while deferred scripts run, so don't go by that alone.
	var booted = false;
	function bootOnce() {
		if (booted) return;
		booted = true;
		boot();
	}
	if (document.readyState === 'complete') setTimeout(bootOnce, 0);
	else {
		document.addEventListener('DOMContentLoaded', bootOnce);
		window.addEventListener('load', bootOnce);
	}
})();
