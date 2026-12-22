/*
 * WI Birds, part 2 of 3: the engine.
 *
 * Runs the critters that species files register with WIBirds.addSpecies()
 * and the yard events they register with WIBirds.addEvent(). Handles the
 * animation loop, drawing, hover and click, the Pause, Speed and
 * season/time buttons, the "Who comes around" list under the yard (with +
 * buttons and each critter's special scenes), reduced motion, and a hidden
 * test panel (add ?debug to the URL).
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
 *           // optional byTime: { dawn: 2 } overrides weight at that time of day
 *     init(c), decide(c, api), drawExtra(ctx, c, box, api), drawUnder(ctx, c, box, api),
 *     // a critter with c.hidden set isn't drawn (a wren inside its nest box);
 *     // c.upright stands it on end, feet to the right (a caterpillar on a stem)
 *     leave(c, api),       // optional: its own way out, instead of the kit's
 *     flee(c, api),        // optional: its own way to bolt (a frog dives in)
 *     scene: 1,            // optional: the only scene it lives in; + goes there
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
 *     critter: 'amcr',             // its button sits under this critter in the
 *                                  // list; without one it goes under "Yard"
 *     scene: 0,                    // optional: where it happens; its button goes there
 *     when: { seasons: [...], times: [...] }, every: [min, max], // seconds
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
	var MAX_CRITTERS = 10; // no more arrive on their own past this
	var MOST_CRITTERS = 15; // the limit with the + buttons and scenes, and per scene in the still picture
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
		def.sprite = { image: new Image(), alpha: null };
		species[def.code] = def;
	};

	WIB.addEvent = function (ev) {
		ev.wait = rand(ev.every[0], ev.every[1]);
		events.push(ev);
	};

	// ------------------------------------------------------------- critters

	var critters = [];
	var particles = [];
	var taken = {}; // spot name -> critter
	var activeEvents = [];
	var calmFor = 0; // seconds the yard stays empty after a scare

	function inSeason(def) {
		var w = def.when;
		return (!w.seasons || w.seasons.indexOf(Y.season()) >= 0) &&
			(!w.times || w.times.indexOf(Y.timeOfDay()) >= 0);
	}

	// Free spots that pass the filter, in the scene on screen when it has any
	// (birds off screen carry on, but newcomers pick where you're looking).
	function freeSpots(filter) {
		var all = Object.keys(SPOTS).filter(function (k) { return !taken[k] && filter(SPOTS[k], k); });
		var here = all.filter(function (k) { return Y.sceneOf(SPOTS[k].x) === Y.view.scene; });
		return here.length ? here : all;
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

	// Fly to a spot (claiming it) or to a point, in short bounding bursts.
	// opts: { frames: [up, down], glide, speed, landFrame(kind),
	//         flareToGround (use glide for landings on the lawn too),
	//         tucked, undulate: { period, flap, amp } for bounding flight,
	//         y (land this high on the spot instead, e.g. low on the trunk) }
	function fly(spotName, x, y, opts) {
		var sx, sy, tx, ty, dur, arc;
		return {
			start: function (c) {
				opts = opts || c.def.flight || {};
				if (spotName) {
					claim(c, spotName);
					tx = SPOTS[spotName].x;
					ty = opts.y != null ? opts.y : SPOTS[spotName].y;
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
				var p = Math.min(1, t / dur);
				var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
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
		var home = { x: SPOTS[c.spot].x, y: SPOTS[c.spot].y };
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
		}, pose('perch', rand(0.4, 0.9)), pose('perch_blink', 0.12), pose('perch', 0.4), faceTo(dir));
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

	// Hitch up (dy < 0) or down the trunk in little jerks. Kit for climbers.
	function climb(dy, frames, hitch) {
		var sy, n, done;
		hitch = hitch || 3;
		return {
			start: function (c) { sy = c.y; n = Math.max(1, Math.round(Math.abs(dy) / hitch)); done = 0; },
			run: function (c, t) {
				var step = Math.floor(t / 0.18);
				if (step > done) {
					done = step;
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

	// One critter bolts (a jay barging onto the tray, say).
	function scare(c) {
		if (c.def.fearless || c.leaving) return;
		if (c.def.holdStill && c.def.holdStill(c, api)) return; // trusts its camouflage
		c.clear();
		c.frozen = 0;
		c.leaving = true;
		c.hidden = false;
		c.bug = null;
		if (c.def.onFlush) c.def.onFlush(c, api);
		if (c.def.flee) c.def.flee(c, api);
		else KITS[c.def.kit].leave(c, true);
	}

	function present() {
		return critters.filter(function (c) { return !c.gone; }).length;
	}

	function spawn(def) {
		if (present() >= MOST_CRITTERS) {
			// a scene needs the room: whoever has been here longest flies off
			var oldest = critters.filter(function (c) {
				return !c.gone && !c.leaving && !c.mob && !c.battle && !c.def.fearless && c.def !== def;
			})[0];
			if (oldest) scare(oldest);
		}
		var c = new Critter(def);
		critters.push(c);
		return c;
	}

	function maxOf(def) {
		return def.when.max || DEFAULT_MAX;
	}

	// true when the yard has all the critters it can hold
	function full() {
		return present() >= MAX_CRITTERS;
	}

	function countOf(def) {
		return critters.filter(function (c) { return c.def === def && !c.gone; }).length;
	}

	// how likely it is to be the next one in, at this time of day
	function arrivalWeight(def) {
		var b = def.when.byTime, t = Y.timeOfDay();
		return b && b[t] != null ? b[t] : def.when.weight || 1;
	}

	// Pick who shows up next, weighted, among critters that belong in this
	// season and time of day and aren't already here in full force.
	function pickArrival() {
		var options = Object.keys(species).map(function (k) { return species[k]; }).filter(function (def) {
			return loaded(def) && inSeason(def) && countOf(def) < maxOf(def);
		});
		if (!options.length || critters.length >= MAX_CRITTERS) return null;
		var total = options.reduce(function (s, d) { return s + arrivalWeight(d); }, 0);
		var r = Math.random() * total;
		for (var i = 0; i < options.length; i++) {
			r -= arrivalWeight(options[i]);
			if (r <= 0) return options[i];
		}
		return options[options.length - 1];
	}

	// What species and event files get to use.
	var api = {
		yard: Y, SPOTS: SPOTS, rand: rand, chance: chance, pick: pick,
		pose: pose, faceTo: faceTo, call: call, wait: wait, fly: fly, sally: sally, hop: hop, walk: walk, climb: climb,
		leave: leave, gone: gone, claim: claim, freeSpots: freeSpots, groupBusy: groupBusy,
		isTaken: function (name) { return !!taken[name]; },
		flush: flush, scare: scare, spawn: spawn,
		setSex: function (c, sex) { c.row = Math.max(0, c.def.sexes.indexOf(sex)); c.sex = c.def.sexes[c.row]; },
		// nobody new shows up for a while (events still spawn their own cast)
		calm: function (secs) { calmFor = Math.max(calmFor, secs); }, full: full, countOf: countOf, maxOf: maxOf,
		particle: function (p) { particles.push(p); },
		critters: function () { return critters; },
		species: function (code) { return species[code] && loaded(species[code]) ? species[code] : null; },
		scenery: null // the drawn yard, for critters that tuck behind parts of it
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
			// as big as fits above the buttons, in whole device pixels per art pixel
			var dpr = window.devicePixelRatio || 1;
			var controls = document.getElementById('birdfeeder-controls');
			var below = (controls ? controls.offsetHeight + 10 : 0) + (viewBar ? viewBar.offsetHeight + 10 : 0) + 16;
			var fit = Math.min(root.clientWidth / W, Math.max(120, window.innerHeight - below) / H);
			SCALE = Math.max(1, Math.floor(fit * dpr)) / dpr;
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
		drawnKey = sceneryKey();
		Y.drawScenery(scenery.getContext('2d'));
		particles = particles.filter(function (p) { return !p.leaf; });
		ambience.forEach(function (a) { if (a.reset) a.reset(); });
		updateViewButtons();
	}

	function frameBox(c) {
		var w = c.def.w, h = c.def.h;
		var a = c.def.anchor[c.frame] || [w / 2, h];
		var x = Math.round(c.face > 0 ? c.x - a[0] : c.x - (w - a[0]));
		var y = Math.round(c.y - a[1] + (c.hopY || 0));
		return { x: x, y: y };
	}

	function drawCritter(c) {
		var def = c.def, w = def.w, h = def.h;
		if (!def.sprite.alpha || c.hidden) return; // hidden: inside a nest box, say
		var i = def.frames.indexOf(c.frame);
		var box = frameBox(c);
		if (c.bug) {
			ctx.fillStyle = '#1a1814';
			ctx.fillRect(Math.round(c.bug.x), Math.round(c.bug.y + Math.sin(performance.now() / 90) * 1.5), 1, 1);
		}
		if (def.drawUnder) def.drawUnder(ctx, c, box, api);
		ctx.save();
		if (c.upright) {
			var a = def.anchor[c.frame];
			ctx.translate(Math.round(c.x), Math.round(c.y));
			ctx.rotate(-Math.PI / 2);
			ctx.scale(c.face, 1);
			ctx.drawImage(def.sprite.image, i * w, c.row * h, w, h, -a[0], -a[1], w, h);
		} else if (c.face < 0) {
			ctx.translate(box.x + w, box.y);
			ctx.scale(-1, 1);
			ctx.drawImage(def.sprite.image, i * w, c.row * h, w, h, 0, 0, w, h);
		} else {
			ctx.drawImage(def.sprite.image, i * w, c.row * h, w, h, box.x, box.y, w, h);
		}
		ctx.restore();
		if (def.drawExtra) def.drawExtra(ctx, c, box, api);
	}

	// a piece of the scenery again, over whatever is behind it
	function drawLayer(layer, cam) {
		if (layer) ctx.drawImage(layer, cam, 0, W, H, cam, -OY, W, H);
	}

	// walking on the lawn where the garden bed's plants stand in front
	function behindBed(c) { return c.y === GROUND && !c.spot && c.x > W + Y.BED_X - 6; }

	var showSpots = false;

	function draw() {
		var cam = Y.camera();
		ctx.clearRect(0, 0, W, H);
		ctx.drawImage(scenery, cam, 0, W, H, 0, 0, W, H);
		ctx.save();
		ctx.translate(-cam, OY);
		// far-off things (crows on their way somewhere) pass behind the oak
		var far = activeEvents.filter(function (a) { return a.def.draw && a.def.behindOak; });
		if (far.length) {
			far.forEach(function (a) { a.def.draw(ctx, a.state, api); });
			drawLayer(Y.layers.oak, cam);
		}
		ambience.forEach(function (a) { if (a.under) a.under(ctx); });
		activeEvents.forEach(function (a) { if (a.def.draw && !a.def.behindOak) a.def.draw(ctx, a.state, api); });
		for (var i = 0; i < particles.length; i++) {
			var p = particles[i];
			ctx.globalAlpha = p.steam ? Math.max(0, Math.min(1, p.life / 1.5)) * 0.8 :
				p.smoke ? Math.max(0, p.life / p.span) * 0.75 : 1;
			ctx.fillStyle = p.color;
			ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w || 1, p.h || 1);
			ctx.globalAlpha = 1;
		}
		// lower on screen = closer = drawn last
		var order = critters.slice().sort(function (a, b) { return (a.def.layer || 0) - (b.def.layer || 0) || a.y - b.y; });
		order.filter(behindBed).forEach(drawCritter);
		drawLayer(Y.layers.bed, cam);
		order.filter(function (c) { return !behindBed(c); }).forEach(drawCritter);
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
	var sinceClock = 0;
	var speed = 1; // the Speed button can fast-forward

	function update(dt) {
		sinceClock += dt;
		if (sinceClock > 30) {
			sinceClock = 0;
			if (sceneryKey() !== drawnKey) rebuildScenery();
		}

		calmFor = Math.max(0, calmFor - dt);
		nextArrival -= dt;
		if (nextArrival <= 0 && !calmFor) {
			var def = pickArrival();
			if (def) spawn(def);
			nextArrival = rand(10, 40);
		}

		events.forEach(function (ev) {
			if (ev.when && ev.when.times && ev.when.times.indexOf(Y.timeOfDay()) < 0) return;
			if (ev.when && ev.when.seasons && ev.when.seasons.indexOf(Y.season()) < 0) return;
			if (activeEvents.some(function (a) { return a.def === ev; })) return;
			ev.wait -= dt;
			if (ev.wait <= 0) {
				ev.wait = rand(ev.every[0], ev.every[1]);
				startEvent(ev);
			}
		});
		activeEvents.forEach(function (a) { a.done = a.def.update(a.state, dt, api); });
		activeEvents = activeEvents.filter(function (a) { return !a.done; });

		critters.forEach(function (c) { c.update(dt); });
		critters = critters.filter(function (c) { return !c.gone; });
		ambience.forEach(function (a) { if (a.update) a.update(dt, api); });

		if (Math.random() < Y.leafFallRate() * dt) {
			var cl = pick(Y.CROWN.concat(Y.TWIG_TUFTS));
			particles.push({
				x: Y.OX + cl[0] + rand(-cl[2], cl[2]) * 0.7, y: cl[1] + rand(-cl[2], cl[2]) * 0.5,
				vx: rand(-3, 3), vy: rand(7, 11), leaf: true, w: 2, t: rand(0, 6),
				color: pick(Y.FOLIAGE[Y.foliage()].colors), floor: GROUND - 1 - Math.floor(rand(0, 3)), life: 40
			});
		}

		if (Y.isWinter() && Math.random() < 2 * dt) {
			// steam off the heated bath
			particles.push({
				x: Y.BATH_X + rand(-14, 14), y: Y.BATH_RIM - 1, vx: rand(-2, 2), vy: -rand(3, 6), steam: true,
				t: rand(0, 6), color: '#ffffff', floor: GROUND, life: rand(2, 3.2)
			});
		}

		if (Y.isWinter() && Math.random() < 3 * dt) {
			// wood smoke from the house's chimney, drifting off on the breeze
			var span = rand(3.5, 5.5);
			particles.push({
				x: Y.CHIMNEY[0] + rand(-1, 1), y: Y.CHIMNEY[1], vx: rand(2, 4), vy: -rand(2.5, 4), smoke: true,
				t: rand(0, 6), color: { night: '#56607a', dusk: '#d4c6cf', dawn: '#e2d4d8' }[Y.timeOfDay()] || '#e9ecf1',
				life: span, span: span, w: 1, h: 1, floor: GROUND
			});
		}

		particles.forEach(function (p) {
			if (p.smoke) {
				// rises, spreads into a wider puff and fades away
				p.t += dt;
				p.x += (p.vx + Math.sin(p.t * 1.3) * 1.5) * dt;
				p.y += p.vy * dt;
				p.vy *= 1 - 0.15 * dt;
				p.life -= dt;
				var age = 1 - p.life / p.span;
				p.w = age < 0.25 ? 2 : age < 0.6 ? 3 : 4;
				p.h = age < 0.25 ? 1 : 2;
				return;
			}
			if (p.steam) {
				p.t += dt;
				p.x += (p.vx + Math.sin(p.t * 1.7) * 3) * dt;
				p.y += p.vy * dt;
				p.life -= dt;
				return;
			}
			if (p.leaf) {
				// flutter side to side on the way down, then rest on the grass
				if (p.y < p.floor) {
					p.t += dt;
					p.x += (p.vx + Math.sin(p.t * 2.2) * 10) * dt;
					p.w = Math.sin(p.t * 2.2) > 0.6 ? 1 : 2;
				}
				p.y = Math.min(p.floor, p.y + p.vy * dt);
				p.life -= dt;
				return;
			}
			p.vy += 60 * dt;
			p.x += p.vx * dt;
			p.y = Math.min(p.floor, p.y + p.vy * dt);
			p.life -= dt;
		});
		particles = particles.filter(function (p) { return p.life > 0; });
	}

	function startEvent(ev) {
		activeEvents.push({ def: ev, state: ev.start(api) || {}, done: false });
	}

	// Scrolled out of view, the yard holds still instead of drawing frames
	// nobody can see (hidden tabs already stop animation frames).
	var onScreen = true;
	if (window.IntersectionObserver) {
		new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; }).observe(canvas);
	}

	function step(now) {
		if (!running) return;
		if (!onScreen) {
			last = now;
			requestAnimationFrame(step);
			return;
		}
		var dt = Math.min(0.1, (now - last) / 1000 || 0);
		last = now;
		// big jumps are split up so fast-forward doesn't skip past landings
		for (var left = dt * speed; left > 0; left -= 0.05) update(Math.min(0.05, left));
		draw();
		requestAnimationFrame(step);
	}

	function stillLife() {
		// For reduced motion: a still picture with whoever belongs here now.
		critters = [];
		particles = [];
		taken = {};
		Object.keys(species).forEach(function (k) {
			var def = species[k];
			if (def.still && loaded(def) && inSeason(def)) critters = critters.concat(def.still(api, function () { return new Critter(def); }));
		});
		// too many for one scene: keep the ones most likely to be around
		critters.sort(function (a, b) { return arrivalWeight(b.def) - arrivalWeight(a.def); });
		var shown = [0, 0];
		critters = critters.filter(function (c) { return ++shown[Y.sceneOf(c.x)] <= MOST_CRITTERS; });
		draw();
	}

	// Every sprite sheet has loaded (or failed and been dropped).
	function ready() {
		return Object.keys(species).every(function (k) { return species[k].sprite.alpha || species[k].sprite.failed; });
	}

	function loaded(def) { return !!def.sprite.alpha; }

	function start() {
		if (running || !ready()) return;
		running = true;
		last = performance.now();
		requestAnimationFrame(step);
	}

	function stop() {
		running = false;
	}

	// ----------------------------------------------------- hover and click

	function toYard(clientX, clientY) {
		var r = canvas.getBoundingClientRect();
		return { x: (clientX - r.left) / r.width * W + Y.camera(), y: (clientY - r.top) / r.height * H - OY, r: r };
	}

	function critterAt(clientX, clientY) {
		var p = toYard(clientX, clientY);
		if (clientX < p.r.left || clientX >= p.r.right || clientY < p.r.top || clientY >= p.r.bottom) return null;
		var x = Math.floor(p.x), y = Math.floor(p.y);
		var order = critters.slice().sort(function (a, b) { return (b.def.layer || 0) - (a.def.layer || 0) || b.y - a.y; });
		for (var i = 0; i < order.length; i++) {
			var c = order[i], w = c.def.w, h = c.def.h;
			if (!c.def.sprite.alpha || c.hidden) continue;
			var box = frameBox(c);
			var sx = x - box.x;
			var sy = y - box.y;
			if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
			if (c.face < 0) sx = w - 1 - sx;
			var fi = c.def.frames.indexOf(c.frame);
			if (c.def.sprite.alpha[((c.row * h + sy) * w * c.def.frames.length + fi * w + sx) * 4 + 3] > 0) return c;
		}
		return null;
	}

	function critterNear(clientX, clientY, reach) {
		var p = toYard(clientX, clientY);
		var best = null, bestD = reach * reach;
		critters.forEach(function (c) {
			var box = frameBox(c);
			var dx = box.x + c.def.w / 2 - p.x, dy = box.y + c.def.h / 2 - p.y;
			if (dx * dx + dy * dy < bestD) { best = c; bestD = dx * dx + dy * dy; }
		});
		return best;
	}

	function tipText(def) { return def.name + (def.note ? ' \u00b7 ' + def.note : ''); }

	var hovered = null;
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
		var c = critterAt(e.clientX, e.clientY);
		if (c) {
			tip.textContent = tipText(c.def);
			tip.style.left = e.clientX + 14 + 'px';
			tip.style.top = e.clientY - 28 + 'px';
			tip.hidden = false;
			canvas.style.cursor = 'pointer';
		} else if (hovered) {
			tip.hidden = true;
			canvas.style.cursor = '';
		}
		hovered = c;
	});

	canvas.addEventListener('mouseleave', function () {
		if (lastPointer === 'touch' || lastPointer === 'pen') return;
		tip.hidden = true;
		canvas.style.cursor = '';
		hovered = null;
	});

	// On touch screens there is no hover, so the first tap names the critter
	// and a second tap on the same one opens iNaturalist.
	canvas.addEventListener('click', function (e) {
		if (swiped) { swiped = false; return; }
		var c = critterAt(e.clientX, e.clientY);
		if (lastPointer !== 'touch' && lastPointer !== 'pen') {
			if (c) window.open(c.def.url, '_blank', 'noopener');
			return;
		}
		clearTimeout(tipTimer);
		if (!c) c = critterNear(e.clientX, e.clientY, 14); // fingers are bigger than chickadees
		if (c && c === hovered && !tip.hidden) {
			tip.hidden = true;
			hovered = null;
			window.open(c.def.url, '_blank', 'noopener');
			return;
		}
		hovered = c;
		if (!c) { tip.hidden = true; return; }
		tip.textContent = tipText(c.def);
		tip.style.left = Math.max(4, Math.min(window.innerWidth - 180, e.clientX - 60)) + 'px';
		tip.style.top = e.clientY - 40 + 'px';
		tip.hidden = false;
		tipTimer = setTimeout(function () { tip.hidden = true; hovered = null; }, 3000);
	});

	// ------------------------------------------------------------ on and off

	function playing() {
		try { return localStorage.getItem(STORAGE_KEY) !== 'off'; } catch (err) { return true; }
	}

	function apply() {
		toggle.hidden = reducedMotion.matches;
		if (speedBtn) speedBtn.hidden = reducedMotion.matches;
		if (who) who.classList.toggle('birdfeeder-still', reducedMotion.matches); // nothing to call in when nothing moves
		if (panel) panel.hidden = reducedMotion.matches;
		toggle.textContent = playing() ? 'Pause' : 'Play';
		toggle.setAttribute('aria-pressed', playing() ? 'false' : 'true');
		updateHint();
		if (reducedMotion.matches) { stop(); stillLife(); return; }
		if (playing()) start(); else { stop(); draw(); }
	}

	function updateHint() {
		if (!hint) return;
		var anyone = Object.keys(species).some(function (k) { return inSeason(species[k]); });
		if (!anyone) hint.textContent = 'Everyone is asleep for the night. Try Day to see them.';
		else if (noHover.matches) hint.textContent = 'Tap a critter for its name, tap again for iNaturalist.';
		else hint.textContent = 'Hover a critter for its name, click it for iNaturalist.';
	}

	// ------------------------------------------------- season and time buttons

	function updateViewButtons() {
		updateHint();
		renderWho();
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

	function setView(seasonName, timeName) {
		Y.view.season = seasonName;
		Y.view.time = timeName;
		if (!critters.length) nextArrival = Math.min(nextArrival, 1);
		rebuildScenery();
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
	// slide the camera over (about 300 ms, eased), or jump with reduced motion
	function setScene(n) {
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
			var k = Math.min(1, (now - t0) / 300);
			var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
			Y.view.camera = Math.round(from + (to - from) * e);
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
		fullBtn.textContent = on ? 'Exit full screen' : 'Full screen';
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
			speedBtn.textContent = 'Speed ' + speed + 'x';
		});
	}

	// --------------------------------------------------------- who's around
	// A list under the yard of every critter that visits in the season and
	// time of day being shown, by how often it comes and then by name: sprite, banding code, name (links to
	// iNaturalist), when it comes, a + button to call in another (up to its
	// max), and buttons for the scenes it stars in. Critters that aren't
	// around right now are listed at the bottom; clicking one goes to a
	// season and time when it is.

	var who = document.getElementById('birdfeeder-who');
	var whoTitle = who && who.querySelector('.birdfeeder-who-title');
	var whoGrid = who && who.querySelector('.birdfeeder-grid');
	var whoAway = who && who.querySelector('.birdfeeder-away');
	var whoRows = [];
	var whoKey = '';

	var SEASONS = ['spring', 'summer', 'fall', 'winter'];
	var TIMES = ['dawn', 'day', 'dusk', 'night'];
	// sections of the list, by how readily a critter turns up (its weight right now)
	var HOW_OFTEN = [{ name: 'Regulars', from: 0.9 }, { name: 'Now and then', from: 0.5 }, { name: 'Rare treats', from: 0 }];

	function cap(word) { return word.charAt(0).toUpperCase() + word.slice(1); }

	function whenText(w) {
		var s = !w.seasons ? 'Year-round'
			: w.seasons.join() === 'fall,winter,spring' ? 'Fall to spring'
			: w.seasons.join() === 'spring,summer,fall' ? 'Spring to fall'
			: w.seasons.map(cap).join(', ');
		var t = !w.times ? 'any time'
			: w.times.join() === 'dawn,day,dusk' ? 'dawn to dusk'
			: w.times.join(' and ');
		return s + ', ' + t;
	}

	function fits(w, s, t) {
		return (!w || !w.seasons || w.seasons.indexOf(s) >= 0) && (!w || !w.times || w.times.indexOf(t) >= 0);
	}

	// Show a season and time when w fits, staying as close to the current
	// view as we can, then run fn.
	function goWhen(w, fn) {
		var s = Y.season(), t = Y.timeOfDay();
		if (!fits(w, s, t)) {
			var ss = w.seasons && w.seasons.indexOf(s) < 0 ? w.seasons[0] : s;
			var tt = w.times && w.times.indexOf(t) < 0 ? w.times[0] : t;
			setView(ss === Y.season() ? Y.view.season : ss, tt === Y.timeOfDay() ? Y.view.time : tt);
		}
		if (fn) fn();
	}

	function el(tag, cls, text) {
		var e = document.createElement(tag);
		if (cls) e.className = cls;
		if (text) e.textContent = text;
		return e;
	}

	function whoButton(cls, label, title, fn) {
		var b = el('button', cls, label);
		b.type = 'button';
		if (title) b.title = title;
		b.addEventListener('click', fn);
		return b;
	}

	// a side view of the critter: def.thumb if it names one, else its perch
	// or standing frame, else its first frame
	function thumbFrame(def) {
		var names = [def.thumb, 'perch', 'stand'];
		for (var i = 0; i < names.length; i++) {
			var k = names[i] ? def.frames.indexOf(names[i]) : -1;
			if (k >= 0) return k;
		}
		return 0;
	}

	// the critter's side view, at up to 2x but no bigger than the owl
	function thumb(def) {
		// trimmed to the drawing: frames have room for raised wings
		var fi = thumbFrame(def), alpha = def.sprite.alpha, stride = def.w * def.frames.length;
		var x0 = def.w, y0 = def.h, x1 = 0, y1 = 0;
		for (var y = 0; y < def.h; y++) {
			for (var x = 0; x < def.w; x++) {
				if (!alpha[(y * stride + fi * def.w + x) * 4 + 3]) continue;
				x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1);
				y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
			}
		}
		var w = x1 - x0, h = y1 - y0, k = Math.min(2, 40 / h, 56 / w);
		var c = el('canvas');
		c.width = w;
		c.height = h;
		c.style.width = Math.round(w * k) + 'px';
		c.style.height = Math.round(h * k) + 'px';
		c.setAttribute('aria-hidden', 'true');
		c.getContext('2d').drawImage(def.sprite.image, fi * def.w + x0, y0, w, h, 0, 0, w, h);
		return c;
	}

	function closeup(def) {
		var img = WIB.art(def.closeup, function () {
			var k = Math.min(2, 40 / img.naturalHeight, 56 / img.naturalWidth);
			img.style.width = Math.round(img.naturalWidth * k) + 'px';
		});
		img.alt = '';
		return img;
	}

	function sceneButton(ev) {
		return whoButton('birdfeeder-scene', ev.name, null, function () {
			if (ev.scene != null && ev.scene !== Y.view.scene) setScene(ev.scene);
			goWhen(ev.when, function () {
				if (!activeEvents.some(function (a) { return a.def === ev; })) startEvent(ev);
			});
		});
	}

	function renderWho() {
		if (!who) return;
		var s = Y.season(), t = Y.timeOfDay();
		var defs = Object.keys(species).map(function (k) { return species[k]; }).filter(loaded);
		defs.sort(function (a, b) { return a.name.localeCompare(b.name); });
		var key = sceneryKey() + defs.length;
		if (key === whoKey) return;
		whoKey = key;
		who.hidden = false;

		whoTitle.textContent = 'Who\u2019s around ' + (t === 'day' || t === 'night' ? 'during the ' : 'at ') + t + ' in ' + s;
		whoGrid.textContent = '';
		whoAway.textContent = '';
		whoRows = [];
		var away = defs.filter(function (def) { return !inSeason(def); });
		var here = defs.filter(inSeason);
		HOW_OFTEN.forEach(function (group, i) {
			var some = here.filter(function (def) {
				var w = arrivalWeight(def);
				return w >= group.from && (!i || w < HOW_OFTEN[i - 1].from);
			});
			if (!some.length) return;
			whoGrid.appendChild(el('h3', 'birdfeeder-section', group.name));
			some.forEach(critterRow);
		});

		function critterRow(def) {
			var row = el('div', 'birdfeeder-critter');
			var pic = el('div', 'birdfeeder-thumb');
			pic.appendChild(el('div', 'birdfeeder-pic')).appendChild(def.closeup ? closeup(def) : thumb(def));
			if (def.bird !== false) pic.appendChild(el('span', 'birdfeeder-code', def.code.toUpperCase()));
			row.appendChild(pic);

			var about = el('div', 'birdfeeder-about');
			var link = el('a', null, def.name);
			link.href = def.url;
			link.target = '_blank';
			link.rel = 'noopener';
			about.appendChild(link);
			about.appendChild(el('span', 'birdfeeder-when', whenText(def.when) + ' \u00b7 up to ' + maxOf(def) + (def.note ? ' \u00b7 ' + def.note : '')));
			var scenes = events.filter(function (ev) { return ev.critter === def.code; });
			if (scenes.length) {
				var box = el('div', 'birdfeeder-scenes');
				scenes.forEach(function (ev) { box.appendChild(sceneButton(ev)); });
				about.appendChild(box);
			}
			row.appendChild(about);

			var plus = whoButton('birdfeeder-plus', '+', 'Call in another ' + def.name, function () {
				if (countOf(def) >= maxOf(def) || present() >= MOST_CRITTERS) return;
				if (def.scene != null && def.scene !== Y.view.scene) setScene(def.scene);
				spawn(def).summoned = true;
				refreshWho();
			});
			plus.setAttribute('aria-label', 'Call in another ' + def.name);
			row.appendChild(plus);
			whoGrid.appendChild(row);
			whoRows.push({ def: def, plus: plus });
		}

		// scenes that don't belong to one critter (or whose critter isn't on the page)
		var loose = events.filter(function (ev) {
			return !ev.critter || !species[ev.critter] || !loaded(species[ev.critter]);
		}).filter(function (ev) { return fits(ev.when, s, t); });
		if (loose.length) {
			var yardRow = el('div', 'birdfeeder-critter birdfeeder-yard');
			var yardAbout = el('div', 'birdfeeder-about');
			yardAbout.appendChild(el('span', 'birdfeeder-yard-label', 'Yard'));
			var yardScenes = el('div', 'birdfeeder-scenes');
			loose.forEach(function (ev) { yardScenes.appendChild(sceneButton(ev)); });
			yardAbout.appendChild(yardScenes);
			yardRow.appendChild(yardAbout);
			whoGrid.appendChild(yardRow);
		}

		renderThings();

		if (away.length) {
			whoAway.appendChild(document.createTextNode('Not around right now: '));
			away.forEach(function (def, i) {
				if (i) whoAway.appendChild(document.createTextNode(', '));
				whoAway.appendChild(whoButton('birdfeeder-go', def.name, 'Go to when it comes around', function () { goWhen(def.when); }));
				whoAway.appendChild(document.createTextNode(' (' + whenText(def.when).replace('Year-round, ', '') + ')'));
			});
		}
		refreshWho();
	}

	// The yard's own features (things.js): the oak, its galls, the plants.
	function renderThings() {
		var things = WIB.yardThings ? WIB.yardThings() : [];
		if (!things.length) return;
		whoGrid.appendChild(el('h3', 'birdfeeder-section', 'Part of the yard'));
		things.forEach(function (th) {
			var row = el('div', 'birdfeeder-critter birdfeeder-thing');
			var pic = el('div', 'birdfeeder-thumb');
			th.canvas.setAttribute('aria-hidden', 'true');
			pic.appendChild(el('div', 'birdfeeder-pic')).appendChild(th.canvas);
			row.appendChild(pic);
			var about = el('div', 'birdfeeder-about');
			var link = el('a', null, th.name);
			link.href = th.url;
			link.target = '_blank';
			link.rel = 'noopener';
			about.appendChild(link);
			about.appendChild(el('span', 'birdfeeder-when', th.note));
			row.appendChild(about);
			whoGrid.appendChild(row);
		});
	}

	function refreshWho() {
		whoRows.forEach(function (r) { r.plus.disabled = countOf(r.def) >= maxOf(r.def) || present() >= MOST_CRITTERS; });
	}

	// ------------------------------------------------------------ debug panel
	// Add ?debug to the page URL for the spot markers and a list of who's where.

	var panel = null;

	function debugPanel() {
		panel = el('div', 'birdfeeder-panel');
		panel.appendChild(whoButton('', 'Spots', 'Show the spots critters can use', function () { showSpots = !showSpots; draw(); }));
		var info = el('span');
		panel.appendChild(info);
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
		rebuildScenery();
		// the garden's drawn plants go in as soon as their picture is here
		Y.art.garden = WIB.art('garden.png', function () {
			whoKey = '';
			rebuildScenery();
			renderWho();
			if (!running) draw();
		});
		updateSceneControls();
		draw(); // show the yard right away; birds join once their sprites load
		listen(noHover, apply);
		listen(reducedMotion, apply);
		if (/[?&]debug\b/.test(location.search)) debugPanel();
		setInterval(refreshWho, 500);
		var codes = Object.keys(species);
		codes.forEach(function (k) {
			var def = species[k];
			def.sprite.image.onload = function () {
				var c = document.createElement('canvas');
				c.width = def.sprite.image.width;
				c.height = def.sprite.image.height;
				var cc = c.getContext('2d');
				cc.drawImage(def.sprite.image, 0, 0);
				def.sprite.alpha = cc.getImageData(0, 0, c.width, c.height).data;
				renderWho();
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
