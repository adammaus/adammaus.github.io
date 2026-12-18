---
layout: page
title: WI Birds
permalink: /wi-birds/
---

<div class="wi-birds">
	<canvas id="birdfeeder" class="birdfeeder" aria-label="A pixel-art Wisconsin backyard with a bird feeder, suet cage, bird bath and tree, visited by Black-capped Chickadees."></canvas>
	<div id="birdfeeder-controls" class="birdfeeder-controls">
		<button type="button" id="birdfeeder-toggle" class="birdfeeder-toggle" hidden>Pause</button>
		<span id="birdfeeder-hint" class="birdfeeder-note">Hover a bird for its name, click it for iNaturalist.</span>
	</div>
	<div id="birdfeeder-tip" class="birdfeeder-tip" role="tooltip" hidden></div>
</div>

<script src="{{ "/assets/js/birdfeeder.js" | relative_url }}" data-sprites="{{ "/assets/birds/bcch.png" | relative_url }}" defer></script>
