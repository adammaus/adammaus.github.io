---
layout: page
title: WI Birds
permalink: /wi-birds/
---

<p class="wi-birds-intro">Welcome to Madison, Wisconsin. Pick a season or time to see who shows up.</p>

<div class="wi-birds">
	<div class="birdfeeder-stage">
		<canvas id="birdfeeder" class="birdfeeder" data-sprites="{{ "/assets/birds/" | relative_url }}" data-version="{{ site.time | date: '%s' }}" aria-label="A pixel-art Wisconsin backyard with a bird feeder, suet cage, bird bath and bur oak, and a second scene with a garden, a pond and a nest box, visited by Black-capped Chickadees, Dark-eyed Juncos, White-throated, White-crowned, Fox and American Tree Sparrows, American Goldfinches, Northern Cardinals, Blue Jays, American Robins, Downy Woodpeckers, Mourning Doves, Red-bellied Woodpeckers, Red-headed Woodpeckers, Yellow-bellied Sapsuckers, Northern Flickers, White-breasted and Red-breasted Nuthatches, Brown Creepers and American Crows by day, American Redstarts, Black-and-white, Palm, Yellow and Yellow-rumped Warblers and Ruby-crowned Kinglets in migration, a House Wren nesting in the box by the pond in spring and summer, Ruby-throated Hummingbirds, Monarch butterflies with a caterpillar on the milkweed, and a Common Green Darner dragonfly in summer, and a Great Horned Owl, an Eastern Screech-Owl or Northern Saw-whet Owl in the oak's hollow and a Deer Mouse at night."></canvas>
		<button type="button" id="birdfeeder-prev" class="birdfeeder-arrow birdfeeder-arrow-left" hidden>&lsaquo;</button>
		<button type="button" id="birdfeeder-next" class="birdfeeder-arrow birdfeeder-arrow-right" hidden>&rsaquo;</button>
		<div id="birdfeeder-dots" class="birdfeeder-dots" role="group" aria-label="Scenes">
			<button type="button" data-scene="0" aria-label="Feeder"></button>
			<button type="button" data-scene="1" aria-label="Garden &amp; pond"></button>
		</div>
	</div>
	<div id="birdfeeder-controls" class="birdfeeder-controls">
		<button type="button" id="birdfeeder-toggle" class="birdfeeder-toggle" hidden>Pause</button>
		<button type="button" id="birdfeeder-speed" class="birdfeeder-toggle" title="Speed up time" hidden>Speed 1x</button>
		<button type="button" id="birdfeeder-full" class="birdfeeder-toggle" hidden>Full screen</button>
		<span id="birdfeeder-hint" class="birdfeeder-note">Hover a bird for its name, click it for its card.</span>
	</div>
	<div id="birdfeeder-view" class="birdfeeder-view" hidden>
		<div class="birdfeeder-group" role="group" aria-label="Scene">
			<button type="button" data-scene="0">Feeder</button>
			<button type="button" data-scene="1">Garden &amp; pond</button>
		</div>
		<div class="birdfeeder-group" role="group" aria-label="Season">
			<button type="button" data-season="spring">Spring</button>
			<button type="button" data-season="summer">Summer</button>
			<button type="button" data-season="fall">Fall</button>
			<button type="button" data-season="winter">Winter</button>
		</div>
		<div class="birdfeeder-group" role="group" aria-label="Time of day">
			<button type="button" data-time="dawn">Dawn</button>
			<button type="button" data-time="day">Day</button>
			<button type="button" data-time="dusk">Dusk</button>
			<button type="button" data-time="night">Night</button>
		</div>
		<button type="button" class="birdfeeder-now">Now</button>
	</div>
	<section id="birdfeeder-who" class="birdfeeder-who" aria-label="Who’s around" hidden></section>
	<div id="birdfeeder-tip" class="birdfeeder-tip" role="tooltip" hidden></div>
</div>

<script src="{{ "/assets/js/wi-birds/yard.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/engine.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/ambience.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/things.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/list.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/bcch.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/deju.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/wtsp.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/sparrows.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/amgo.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/noca.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/blja.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/amro.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/modo.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/nuthatches.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/brcr.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/migrants.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/dowo.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/rbwo.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/rhwo.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/ybsa.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/nofl.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/howr.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/rthu.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/amcr.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/coha.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/ghow.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/small-owls.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/cogd.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/mona.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/mouse.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/egsq.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/chip.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/cago.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/bufr.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/cows.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/rpbb.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/moths.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/ecot.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/amto.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/bat.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/firefly.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/species/cater.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/events/hawk.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/events/mob.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ "/assets/js/wi-birds/events/battle.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
