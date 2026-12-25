/*
 * Links to a recording with data-sound play it right there, and pause it on
 * the next click. Without this script the link opens the recording.
 */
(function () {
	'use strict';

	document.querySelectorAll('a[data-sound]').forEach(function (link) {
		var name = link.textContent;
		var sound = null;

		function show() {
			link.classList.toggle('playing', !sound.paused);
			link.textContent = sound.paused ? name : 'Pause';
		}

		link.setAttribute('role', 'button');
		link.addEventListener('click', function (e) {
			if (e.ctrlKey || e.metaKey || e.shiftKey) return; // wants its own tab
			e.preventDefault();
			if (!sound) {
				sound = new Audio(link.href);
				['play', 'pause', 'ended'].forEach(function (when) { sound.addEventListener(when, show); });
			}
			if (sound.paused) sound.play();
			else sound.pause();
		});
		link.addEventListener('keydown', function (e) {
			if (e.key !== ' ') return;
			e.preventDefault();
			link.click();
		});
	});
})();
