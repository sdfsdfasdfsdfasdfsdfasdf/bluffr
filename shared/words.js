// Topic packs. Each topic has 16 words; each word has clues the computer players can use,
// and which also tell them a player's clue fits. The first clues are the obvious ones;
// the long tail is there so the bots accept the many fair clues a person might give.
// A word may have spaces ("Star Wars"); a clue is one word.
import { tooClose } from "./brain.js";
import { MORE, MORE2, MORE3 } from "./more.js";

const EXTRA = {};
for (const r of [MORE, MORE2, MORE3].join("\n").trim().split("\n")) { const i = r.indexOf(":"); if (i < 0) continue; const k = r.slice(0, i).trim(); EXTRA[k] = [...(EXTRA[k] || []), ...r.slice(i + 1).trim().split(/\s+/)]; }

// clues that give the word away ("toast" for Toaster) are dropped: nobody may say them
const T = (name, icon, vague, rows) => ({
  vague: vague.trim().split(/\s+/),
  name,
  icon,
  words: rows.trim().split("\n").map((r) => {
    const [word, clues] = r.split(":");
    const all = [...clues.trim().split(/\s+/), ...(EXTRA[word.trim()] || [])].map((c) => c.toLowerCase());
    return { word: word.trim(), clues: [...new Set(all)].filter((c) => !tooClose(c, word.trim())) };
  }),
});

export const TOPICS = {
  animals: T("Animals", "🐾", "wild creature nature habitat alive instinct species diet movement young zoo pet cute dangerous big small", `
Elephant: trunk huge grey ivory memory africa tusks heavy ears big circus herd stomp peanuts india wrinkly mammoth gentle safari giant
Penguin: waddle tuxedo ice antarctica flightless fish cold black white bird slide huddle emperor snow swim zoo cute colony feet
Giraffe: tall neck spots leaves africa savanna long legs tongue yellow brown tree high safari patterns zoo gentle heights spotted
Shark: fins teeth ocean predator jaws blood swim sea bite great white hammerhead scary attack fin gills fish dangerous beach week
Kangaroo: pouch hop australia joey boxing jump tail baby outback bounce legs marsupial carry brown strong punch hopping
Owl: night hoot wise feathers eyes nocturnal bird head turn mouse hunt tree branch barn snowy wisdom feathered beak talons
Snake: slither scales venom hiss reptile long fangs cobra python rattle poison skin shed tongue grass jungle bite coil legless
Dolphin: smart ocean flipper clicks playful swim blowhole sea mammal jump fin grey friendly intelligent pod tricks splash wave
Lion: mane roar pride king africa hunter savanna cat big golden jungle cub lioness predator brave mufasa fierce yellow claws
Frog: ribbit green jump pond tadpole croak tongue lily pad slimy prince hop swamp amphibian legs flies wet bumpy toad
Bat: night cave wings echo vampire upside nocturnal fly flying black dark hang sleep blind halloween bugs squeak batman fangs
Octopus: tentacles ink eight ocean suckers smart squishy arms sea legs camouflage squid slimy purple escape soft deep
Horse: saddle gallop mane hooves ride stable neigh pony hay carrot race cowboy farm tail jockey trot shoe field strong
Bee: honey sting buzz hive yellow flowers pollen black stripes queen insect wings garden busy bumble swarm wax small fly
Turtle: shell slow beach reptile old green swim sea ocean eggs hide pond tortoise race patient ninja crawl ancient
Wolf: howl pack moon forest grey hunter fur dog wild teeth snow alpha pup bite fang hunting woods scary werewolf
`),
  food: T("Food", "🍕", "tasty snack meal hungry flavor recipe fresh yummy dinner lunch eat delicious cook kitchen restaurant", `
Pizza: slice cheese pepperoni italy oven crust delivery dough tomato box party friday toppings triangle mozzarella pineapple greasy round
Sushi: rice raw fish japan seaweed chopsticks wasabi salmon tuna roll soy ginger expensive restaurant cold japanese bite
Taco: shell mexico tuesday salsa folded beef crunchy tortilla cheese lettuce spicy guacamole hot meat sauce mexican truck
Burger: bun patty fries beef grill cheese pickles meat ketchup fast food lettuce mcdonalds bbq onion big burgers drive
Pancake: syrup breakfast flat flip batter stack butter morning round fluffy maple pan blueberry sunday brunch sweet griddle
Popcorn: movie kernel butter salty microwave cinema pop snack corn bucket fluffy yellow crunchy bowl theater film
Spaghetti: noodles italy sauce twirl meatballs fork long pasta tomato italian dinner red cheese parmesan messy boil bolognese
Ice-cream: cone cold scoop summer melt sweet vanilla chocolate dessert truck sundae sprinkles frozen strawberry lick freezer creamy
Chocolate: cocoa sweet brown bar melt candy dessert milk dark treat sugar valentine easter rich bunny chip cake hot
Watermelon: summer seeds red green juicy rind picnic fruit big water slice sweet stripes heavy pink cold refreshing
Banana: yellow peel monkey bunch curved slip fruit split bread smoothie potassium ripe tropical brown long minion
Donut: hole glaze sprinkles sweet police fried ring round pink homer coffee dozen pastry dough sugar jam frosting
Soup: bowl spoon hot broth sick liquid steam warm chicken noodle tomato winter cold vegetables can slurp spoonful
Salad: lettuce healthy dressing greens bowl tomato fresh vegetables leafy diet caesar cucumber light crunchy side fork
Cake: birthday candles frosting sweet bake layers party slice dessert wedding cream chocolate oven sponge celebrate icing
Egg: shell yolk breakfast chicken scrambled fried white easter boiled omelette crack hatch oval nest bacon toast runny
`),
  places: T("Places", "🗺️", "visit location people busy trip inside crowd local famous public building city town go somewhere", `
Beach: sand waves sunscreen towel ocean shells summer sun swim sea tan umbrella surf vacation castle hot seagull bikini
Library: books quiet shelves reading borrow study shush librarian card silence desk tables novels return late computers
Hospital: doctor nurse sick beds emergency surgery ambulance patient medicine injury healthy visit doctors broken baby gown
Airport: planes luggage security gate flights passport terminal travel suitcase delay boarding pilot runway vacation duty
School: teacher class homework desks students lunch bell kids test learn principal recess books bus locker grades friends
Zoo: animals cages visit keeper tickets exhibits family lions monkeys elephants penguins safari kids feeding enclosure
Cinema: screen popcorn tickets dark seats film trailers movie watch theater snacks premiere date projector sticky
Gym: weights sweat treadmill muscles workout lockers fitness exercise strong lift membership trainer run reps bench
Farm: barn tractor cows crops fields hay chickens pigs farmer sheep horse eggs milk country rural fence
Museum: art history exhibits quiet statues ancient paintings dinosaur bones gallery tour old culture artifacts curator
Casino: cards chips gamble dice vegas slots luck poker money roulette jackpot bet blackjack win lose
Church: pews pray sunday choir steeple wedding quiet god bible priest bell holy cross worship stained
Desert: sand hot dry cactus camel dunes sun sahara thirst heat mirage oasis empty scorpion barren
Castle: king moat knights towers stone medieval throne queen princess walls drawbridge fortress royal dragon kingdom
Restaurant: menu waiter table tip chef order dinner food eat reservation bill kitchen date dishes waitress meal
Mall: shopping stores escalator food court clothes teens hangout parking busy weekend bags sales fountain cinema walk friends money buy pretzel
`),
  sports: T("Sports", "🏆", "compete athlete practice win score team skill training medal fans game play ball olympics coach", `
Soccer: goal kick pitch referee worldcup net feet ball messi penalty striker cleats grass card offside keeper
Basketball: hoop dribble dunk court tall net orange ball nba jordan shoot lebron three bounce point sneakers
Tennis: racket net serve court wimbledon love yellow ball grass match set ace clay deuce volley
Golf: club hole green caddy swing par quiet ball tee course putt birdie cart tiger
Swimming: pool laps goggles stroke dive water lanes splash wet freestyle butterfly cap olympics breathe
Boxing: gloves ring punch rounds knockout bell fight boxer jab hook champion belt corner rocky
Baseball: bat pitcher diamond homerun glove innings bases ball strike catcher mitt hotdog yankees swing
Hockey: puck ice stick skates goalie rink fights canada cold net slapshot nhl helmet zamboni
Skiing: snow slopes poles mountain lift winter downhill cold boots goggles alps chalet jump resort
Surfing: waves board beach ocean balance wax shark wetsuit hawaii ride tube dude wipeout paddle
Bowling: pins lane strike spare alley ball shoes gutter roll ten score holes rent
Football: touchdown quarterback helmet tackle field superbowl yards pass kick nfl pads endzone throw
Cycling: pedal wheels helmet tour race chain road bike bicycle gears lycra uphill france spokes
Archery: bow arrow target aim string quiver bullseye shoot robin hood precision feather focus
Karate: belt kick chop dojo japan white fight black martial sensei punch board kata
Skateboarding: ramp tricks wheels board ollie grind park skater halfpipe kickflip helmet street fall
`),
  jobs: T("Jobs", "💼", "work career skill salary training busy expert shift helpful tools uniform office boss paid hard job", `
Firefighter: hose flames truck ladder rescue siren brave station helmet smoke water heat alarm axe hero emergency boots red pole dalmatian burning danger engine
Doctor: patient stethoscope medicine hospital diagnose coat health sick prescription clinic nurse surgery checkup white needle
Chef: kitchen knife cook hat recipe restaurant taste food meal stove menu ramsay apron spicy dishes
Pilot: plane cockpit flying captain sky uniform runway airport fly wings travel clouds altitude landing
Teacher: class lesson chalk homework students grades school board learn kids test apple desk classroom
Police: badge arrest siren uniform law handcuffs patrol cop officer crime gun car detective ticket jail
Farmer: crops tractor harvest fields cows soil early barn animals hay plant seeds overalls rooster
Dentist: teeth drill floss cavity chair mouth braces smile toothbrush clean checkup open pain filling
Artist: paint brush canvas creative gallery sketch colors draw picture easel museum pencil portrait
Astronaut: space rocket moon suit orbit floating nasa helmet stars launch gravity mars planet
Barber: scissors haircut chair clippers shave beard mirror hair cut shop trim razor fade
Lifeguard: pool beach whistle rescue chair swim red tower save drowning watch summer float
Magician: tricks wand hat rabbit cards illusion vanish magic show disappear saw cape abracadabra
Plumber: pipes leak wrench toilet drain water sink fix bathroom flood mario clog tools
Lawyer: court judge case suit argue law contract trial client jury objection defend sue
Photographer: camera lens flash pictures studio smile focus photo shoot wedding model portrait snap
`),
  things: T("Household", "🏠", "useful home daily common object indoors handy simple buy shelf room house thing everyday", `
Toaster: bread crumbs breakfast heat pop slot kitchen toast burn hot morning bagel waffle crispy
Pillow: sleep soft head bed feathers fluffy fight case rest nap night comfy cushion
Mirror: reflection glass face bathroom look shiny vain wall makeup selfie hair smash
Clock: time hands tick alarm wall hours numbers minutes seconds tock late watch round
Umbrella: rain open handle wet cover storm fold dry weather shade poppins drops
Fridge: cold food door kitchen milk magnets freezer ice snacks fresh leftovers light
Vacuum: suck dust carpet loud clean bag cord floor dirt hoover chores noise
Television: screen remote channels shows watch couch news tv cartoons movies series ads
Toothbrush: teeth bristles morning paste clean mouth minty brush dentist night sink
Candle: wax flame wick scent light birthday melt fire smell dark romantic blow
Scissors: cut sharp paper blades handles hair snip craft open close rock
Key: lock door metal ring lost open car house keychain unlock pocket spare
Blanket: warm cozy bed cover soft cold couch wrap wool sleep fluffy snuggle
Soap: bubbles wash hands clean slippery bath bar shower foam germs smell
Broom: sweep floor dust witch bristles handle clean stick dustpan fly sweeping
Lamp: light shade bulb switch desk bright bedside glow lightbulb reading night
`),
  nature: T("Nature", "🌿", "outdoors scenery earth wild natural view powerful beautiful travel photo weather planet huge outside", `
Volcano: lava erupt mountain ash hot magma island hawaii smoke explode fire rock pompeii crater
Rainbow: colors rain sun arc gold seven sky leprechaun pot bright pride light prism
Tornado: spin wind funnel storm destroy twist kansas cyclone twister dangerous sky dorothy
Waterfall: cliff water falling mist river loud pool niagara drop splash rainbow rocks
Glacier: ice slow cold melting arctic huge blue frozen mountain iceberg climate snow
Jungle: vines humid trees monkeys dense green rain tropical amazon tigers wild tarzan
Moon: night crater tide full orbit white astronaut sky space light round cheese wolf
Thunder: loud storm lightning boom clouds rumble scary rain flash weather crash
Cave: dark bats rocks echo underground stalactite bear deep explore damp stone hidden
River: flow water bank fish bridge current stream boat swim long nile canoe
Island: water palm alone sand tropical boat surrounded beach ocean stranded vacation coconut
Mountain: peak climb snow tall hike summit rocky everest high cold steep alps
Forest: trees woods leaves deer hiking shade green camping wild owl pine bear
Snowflake: winter cold unique white crystal falling tiny frozen ice christmas melt delicate
Sunset: orange evening horizon pretty sky dusk romantic pink night beach golden view
Earthquake: shake ground fault crack richter tremble damage disaster california rumble building
`),
  fantasy: T("Make-believe", "🐉", "story legend myth imaginary movie costume magical book fiction halloween fairytale scary pretend powers", `
Dragon: fire wings scales hoard knight breathe fly treasure cave lizard green huge egg roar
Wizard: wand spell beard hat magic robe staff merlin gandalf potion old tower book
Vampire: blood fangs coffin night garlic bite cape dracula bat sun pale stake castle
Mermaid: tail ocean singing fins scales sailor princess sea swim shell fish ariel water
Zombie: brains undead slow bite apocalypse moan rotten walking dead grave green virus
Unicorn: horn rainbow horse magical white sparkle rare pink glitter pony mythical cute
Ghost: boo haunted sheet transparent spooky dead float white scary halloween invisible chains
Pirate: ship treasure parrot eyepatch plank rum map sea hook captain gold sword ahoy
Robot: metal beep machine circuits future battery program ai android computer arms steel
Alien: space ufo green planet invasion probe saucer martian mars et antennae stars
Werewolf: moon howl transform fur bite silver claws full wolf night monster hairy
Fairy: wings tiny dust wand magic tooth sparkle pixie tinkerbell flower glitter fly
Superhero: cape powers mask save villain city flying strong hero comic suit justice
Witch: broom cauldron potion cat spell hat green black halloween wart magic oz
Giant: huge tall beanstalk stomp club big ogre jack strong castle clouds feet
Ninja: stealth black sword shadow japan stars silent sneaky martial mask fight turtles
`),
  movies: T("Movies", "🎬", "film cinema classic famous hit blockbuster actor director watch sequel scene popcorn hollywood story", `
Titanic: ship iceberg sink ocean romance door jack rose 1912 tragedy sank leonardo heart necklace lifeboat drown
Star Wars: lightsaber jedi force vader space galaxy yoda skywalker darth empire rebels droid chewbacca saga
Jurassic Park: dinosaurs island trex raptor park amber gates jeep scientist dna escape roar velociraptor
Frozen: elsa anna snow ice sisters olaf snowman sing disney cold princess winter queen reindeer arendelle
Toy Story: woody buzz toys cowboy andy space disney pixar sheriff lightyear friends rex playroom
Shrek: ogre green donkey swamp fiona layers onion princess dragon farquaad fairytale scottish
Avatar: blue pandora alien tall tree jungle navi cameron planet 3d tribe floating
Jaws: shark beach boat fin ocean bite bigger scary summer great white attack music
Lion King: simba lion africa mufasa scar pride cub hakuna rock king circle disney
Finding Nemo: fish clownfish ocean dory father lost reef orange swim forget turtle sydney
Spider-Man: web peter parker swing new york mask red blue hero marvel sense climb
Batman: bat gotham dark knight joker cape wayne robin bruce cave rich night signal
Home Alone: kid christmas burglars traps alone family paint scream holiday kevin house
Harry Potter: wizard hogwarts wand scar magic glasses spells owl broomstick quidditch hermione voldemort
The Matrix: pill red blue neo simulation computer bullet code green black sunglasses
Back to the Future: time car delorean marty doc travel 1985 clock past lightning hoverboard
`),
  games: T("Video games", "🎮", "game play controller console level boss player online score win screen pixel retro character fun", `
Minecraft: blocks craft build creeper mine pickaxe steve diamond cubes survival dig villagers
Fortnite: battle royale build dance bus storm skins victory emote island squad
Mario: plumber mushroom jump princess peach luigi nintendo pipe red mustache bowser coins kart
Pac-Man: ghosts dots maze yellow eat circle arcade pellets chomp waka cherry
Tetris: blocks lines falling shapes stack puzzle clear russian rotate gameboy
Pokemon: pikachu catch ball trainer evolve cards ash cute yellow electric battle
Zelda: link sword hyrule shield princess triforce green elf adventure dungeon
Sonic: hedgehog blue fast rings speed sega spin running emerald tails
Roblox: blocky avatar robux games kids online build obby noob oof
Among Us: impostor crewmate vent spaceship sus vote kill tasks emergency colors
Call of Duty: war soldier gun shooter military sniper zombies multiplayer battlefield
Animal Crossing: island villagers bells raccoon nook fishing turnips cozy town relax
Angry Birds: slingshot pigs birds red fling launch phone tower destroy app
Candy Crush: match sweets three phone level colors puzzle swipe lives app
Grand Theft Auto: cars crime city steal police wanted heist driving chaos guns
Subway Surfers: run train tracks coins graffiti endless mobile jump dodge police dog hoverboard skate phone swipe kids rail
`),
  pop: T("Pop culture", "📱", "internet trend viral famous online popular phone app brand fans social everyone kids", `
Emoji: smiley face text yellow icon heart laugh cry thumbs phone message tiny
Meme: funny joke picture viral internet caption share cat template laugh reddit
Selfie: photo phone camera face pose stick mirror front instagram smile filter
TikTok: dance video short scroll viral app trend phone sounds lipsync creator
YouTube: video channel subscribe like watch views upload vlog creator red play
Netflix: stream shows binge watch series chill movies subscription remote
Instagram: photos filter story likes feed followers posts reel influencer
Podcast: talk listen episode audio microphone host interview radio headphones
Influencer: followers sponsor brand famous instagram tiktok post likes creator
Barbie: doll pink blonde ken plastic dreamhouse toy fashion movie girl
Lego: bricks build blocks colorful toy step pieces sets plastic denmark
SpongeBob: sponge yellow squarepants patrick krabby bikini bottom ocean cartoon pineapple
Disney: mickey mouse castle princess cartoon magic park animation walt
Marvel: superheroes avengers comics ironman hulk thor movies stan universe
Hello Kitty: cat cute white bow pink japan sanrio mouthless kawaii
Fidget Spinner: spin toy bearing hand fingers fad twirl stress gadget
`),
  music: T("Music", "🎵", "sound song listen band tune loud beat play notes perform stage melody concert radio", `
Guitar: strings strum chords rock electric acoustic pick amp solo frets band
Drums: beat sticks loud rhythm snare cymbal drummer bang kick band
Piano: keys black white grand notes chopin classical pedal play keyboard
Violin: bow strings orchestra classical chin fiddle strad small play
Trumpet: brass blow jazz loud horn valves band fanfare mouthpiece
Microphone: sing voice speak stage karaoke loud stand amp record mic
Concert: stage crowd tickets band live lights loud tour fans show
DJ: turntables mix party beats club scratch decks music records dance
Rap: rhymes beats lyrics flow hiphop mic freestyle verses battle
Opera: singing loud italian drama soprano theater classical aria tenor
Karaoke: sing lyrics screen microphone bar fun friends song duet
Headphones: ears listen music wireless noise bass cord over private
Rock: guitar loud band electric metal drums concert hair roll
Jazz: saxophone smooth improv swing trumpet blues club cool new orleans
Orchestra: conductor violins symphony classical baton instruments strings
Choir: singing church voices group harmony robes hymns soprano alto
`),
  vehicles: T("Vehicles", "🚗", "travel ride drive wheels transport engine fast move journey passengers fuel road trip", `
Car: drive wheels road engine steering gas seatbelt traffic honk garage park
Bicycle: pedal wheels chain helmet bell ride bike spokes seat kickstand
Train: tracks station rails choo carriages ticket conductor steam railway
Helicopter: blades rotor hover fly chopper pilot rescue noise propeller
Submarine: underwater ocean periscope deep navy sonar dive yellow torpedo
Motorcycle: bike helmet leather fast engine two wheels biker loud harley
Bus: school yellow stop passengers driver route ticket double decker
Taxi: yellow cab driver fare meter city ride hail uber
Hot Air Balloon: basket float sky fire colorful up wind burner flight
Rocket: space launch blast nasa moon fuel countdown astronaut fire
Sailboat: wind sails ocean boat mast lake regatta captain sailor
Ambulance: emergency siren hospital paramedic sick urgent lights stretcher
Scooter: kick handle two wheels electric ride sidewalk vespa push
Limousine: long fancy rich celebrity prom driver chauffeur black wedding
Monster Truck: huge wheels crush jump loud show cars big mud
Canoe: paddle river lake row wooden narrow camp splash kayak
`),
  holidays: T("Celebrations", "🎉", "party celebrate family gifts special day year fun tradition decorations food friends happy", `
Christmas: tree presents santa snow december reindeer stockings lights gifts carols elves
Halloween: costume candy pumpkin trick treat spooky october ghosts witch scary
Easter: eggs bunny chocolate hunt spring basket chick sunday pastel
Thanksgiving: turkey family dinner pie november thanks stuffing parade gravy
Valentine's Day: love hearts roses chocolate cupid date card red romance
New Year: midnight countdown fireworks resolution party champagne kiss ball
Birthday: cake candles presents party balloons wish age song older
Prom: dance dress suit tuxedo corsage limo date king queen school seniors night photos formal gown ask fancy music
Fourth of July: fireworks america independence flag barbecue parade usa red
St Patrick's Day: green irish shamrock leprechaun luck parade pot gold
Wedding: bride groom ring vows dress cake church marry kiss
Graduation: cap gown diploma school ceremony toss speech degree
April Fools: prank joke trick funny fake laugh gag april
Sleepover: friends pajamas pillows movies snacks night late gossip sleeping bag games truth dare stay sleep fort pizza scary
Mother's Day: mom flowers breakfast card may love family brunch
Snow Day: cancelled school snow cold sled snowman home free surprise winter morning news blizzard cocoa snowball lazy
`),
  countries: T("Countries", "🌍", "travel country flag language culture people capital map visit abroad passport food famous", `
USA: america stars stripes washington eagle hollywood burgers states liberty
Japan: tokyo sushi anime samurai cherry blossom ninja fuji tech
France: paris eiffel baguette wine croissant cheese louvre beret french
Italy: rome pizza pasta boot venice colosseum gondola gelato italian
Egypt: pyramids pharaoh nile desert sphinx mummy cairo camels ancient
Brazil: rio soccer samba carnival amazon beach football portuguese
Australia: kangaroo sydney outback koala reef aussie surfing desert
Canada: maple syrup hockey moose sorry snow toronto mounties cold
Mexico: tacos sombrero desert spanish aztec cancun tequila fiesta
China: wall dragon panda beijing rice chopsticks lanterns huge
India: taj mahal curry spices cricket bollywood elephants delhi
England: london queen tea rain big ben bus red royal accent
Greece: athens islands olympics gods ruins olives white blue
Ireland: green shamrock dublin irish luck rain pubs leprechaun
Spain: paella flamenco madrid barcelona siesta bulls football sun beaches tapas spanish guitar orange hot olive
Germany: berlin sausages beer pretzels cars autobahn castles oktoberfest german football wall bread efficient lederhosen
`),
};

export const TOPIC_IDS = Object.keys(TOPICS);
