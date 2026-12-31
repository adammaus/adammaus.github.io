/*
 * WI Birds: sound, for scenes that have some (only the New Year's party so far).
 *
 * The yard is silent until somebody clicks: on the sound button, which shows
 * on the days there is something to hear, or on the button of a scene with
 * sound: true. Everything is made here in the browser, with no recordings: the
 * notes by Web Audio, the words by the browser's own voice, if it has one.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.engine) return;
	var E = WIB.engine, Y = WIB.yard;

	var Audio = window.AudioContext || window.webkitAudioContext;
	var voice = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
	var button = document.getElementById('birdfeeder-sound');
	var ON = 20, OFF = 21; // the button's pictures in assets/birds/buttons.png
	var VOLUME = 0.3;

	var on = false, muted = false; // muted: somebody switched it off by hand
	var audio = null, out = null, hiss = null;

	function setUp() {
		if (audio || !Audio) return;
		audio = new Audio();
		out = audio.createGain();
		out.gain.value = VOLUME;
		out.connect(audio.createDynamicsCompressor()).connect(audio.destination);
		// a second of noise, for the drums
		hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
		var data = hiss.getChannelData(0);
		for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
	}

	// Only ever switched on from a click: browsers insist on it.
	function set(to) {
		on = to;
		if (on) {
			setUp();
			if (audio) audio.resume();
			if (voice) voice.speak(new window.SpeechSynthesisUtterance('')); // iPhones want the first word in the click, too
		} else {
			if (audio) audio.suspend();
			if (voice) voice.cancel();
		}
		if (button) E.relabel(button, on ? ON : OFF, on ? 'Sound on' : 'Sound off', on ? 'Sound' : 'Muted');
	}

	// not while the yard is sped up: a song at ten times the speed is no song
	function audible() { return on && E.speed() === 1; }

	// loud right away, then dying down over so many seconds
	function envelope(at, secs, volume) {
		var g = audio.createGain();
		g.gain.setValueAtTime(0.0001, at);
		g.gain.linearRampToValueAtTime(volume, at + 0.008);
		g.gain.exponentialRampToValueAtTime(0.0001, at + secs);
		g.connect(out);
		return g;
	}

	// A note, so many seconds from now. pitch: in half steps from middle C.
	// o: { wave, volume, slideTo (Hz, for a drum) }
	function note(delay, pitch, secs, o) {
		if (!audible() || !audio) return;
		var at = audio.currentTime + Math.max(0, delay), osc = audio.createOscillator(), hz = 261.63 * Math.pow(2, pitch / 12);
		osc.type = o.wave || 'triangle';
		osc.frequency.setValueAtTime(hz, at);
		if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, at + secs);
		osc.connect(envelope(at, secs, o.volume || 0.3));
		osc.start(at);
		osc.stop(at + secs + 0.02);
	}

	// a puff of noise: a shaker or a snare. above: the lowest pitch in it (Hz)
	function puff(delay, secs, volume, above) {
		if (!audible() || !audio) return;
		var at = audio.currentTime + Math.max(0, delay), src = audio.createBufferSource(), high = audio.createBiquadFilter();
		src.buffer = hiss;
		high.type = 'highpass';
		high.frequency.value = above;
		src.connect(high).connect(envelope(at, secs, volume));
		src.start(at);
		src.stop(at + secs + 0.02);
	}

	function say(words) {
		if (!audible() || !voice) return;
		if (voice.pending) voice.cancel(); // a slow voice skips a number rather than fall behind
		var u = new window.SpeechSynthesisUtterance(words);
		u.lang = 'en-US';
		u.rate = 1.15;
		u.pitch = 1.3;
		voice.speak(u);
	}

	// The button is there on days with a scene that has sound.
	function showButton() {
		if (!button) return;
		button.hidden = E.reducedMotion.matches || !(Audio || voice) || !E.events.some(function (ev) {
			return ev.sound && (!ev.when || !ev.when.day || ev.when.day === Y.specialDay());
		});
		if (button.hidden && on) set(false);
	}

	if (button) {
		button.addEventListener('click', function () {
			muted = on;
			set(!on);
		});
		WIB.addAmbience({ reset: showButton }); // with every new day
	}

	WIB.sound = {
		note: note, puff: puff, say: say, audible: audible,
		// somebody clicked on a scene with sound
		invited: function () { if (!on && !muted) set(true); }
	};
})();
