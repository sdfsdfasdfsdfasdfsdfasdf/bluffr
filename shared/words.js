// Topic packs. Each topic has 16 words; each word has clues the computer players can use,
// and which also help them judge other players' clues.
const T = (name, icon, vague, rows) => ({
  vague: vague.split(" "),
  name,
  icon,
  words: rows.trim().split("\n").map((r) => {
    const [word, clues] = r.split(":");
    return { word: word.trim(), clues: clues.trim().split(/\s+/) };
  }),
});

export const TOPICS = {
  animals: T("Animals", "🐾", "wild creature nature habitat alive instinct species diet movement young", `
Elephant: trunk huge grey ivory memory africa tusks
Penguin: waddle tuxedo ice antarctica flightless fish cold
Giraffe: tall neck spots leaves africa savanna long
Shark: fins teeth ocean predator jaws blood swim
Kangaroo: pouch hop australia joey boxing jump tail
Owl: night hoot wise feathers eyes nocturnal bird
Snake: slither scales venom hiss reptile long fangs
Dolphin: smart ocean flipper clicks playful swim blowhole
Lion: mane roar pride king africa hunter savanna
Frog: ribbit green jump pond tadpole croak tongue
Bat: night cave wings echo vampire upside nocturnal
Octopus: tentacles ink eight ocean suckers smart squishy
Horse: saddle gallop mane hooves ride stable neigh
Bee: honey sting buzz hive yellow flowers pollen
Turtle: shell slow beach reptile old green swim
Wolf: howl pack moon forest grey hunter fur
`),
  food: T("Food", "🍕", "tasty snack meal hungry flavor recipe fresh yummy dinner lunch", `
Pizza: slice cheese pepperoni italy oven crust delivery
Sushi: rice raw fish japan seaweed chopsticks wasabi
Taco: shell mexico tuesday salsa folded beef crunchy
Burger: bun patty fries beef grill cheese pickles
Pancake: syrup breakfast flat flip batter stack butter
Popcorn: movie kernel butter salty microwave cinema pop
Spaghetti: noodles italy sauce twirl meatballs fork long
Ice-cream: cone cold scoop summer melt sweet vanilla
Chocolate: cocoa sweet brown bar melt candy dessert
Watermelon: summer seeds red green juicy rind picnic
Banana: yellow peel monkey bunch curved slip fruit
Donut: hole glaze sprinkles sweet police fried ring
Soup: bowl spoon hot broth sick liquid steam
Salad: lettuce healthy dressing greens bowl tomato fresh
Cake: birthday candles frosting sweet bake layers party
Egg: shell yolk breakfast chicken scrambled fried white
`),
  places: T("Places", "🗺️", "visit location people busy trip inside crowd local famous public", `
Beach: sand waves sunscreen towel ocean shells summer
Library: books quiet shelves reading borrow study shush
Hospital: doctor nurse sick beds emergency surgery ambulance
Airport: planes luggage security gate flights passport terminal
School: teacher class homework desks students lunch bell
Zoo: animals cages visit keeper tickets exhibits family
Cinema: screen popcorn tickets dark seats film trailers
Gym: weights sweat treadmill muscles workout lockers fitness
Farm: barn tractor cows crops fields hay chickens
Museum: art history exhibits quiet statues ancient paintings
Casino: cards chips gamble dice vegas slots luck
Church: pews pray sunday choir steeple wedding quiet
Desert: sand hot dry cactus camel dunes sun
Castle: king moat knights towers stone medieval throne
Restaurant: menu waiter table tip chef order dinner
Space-station: orbit astronaut floating gravity rocket earth science
`),
  sports: T("Sports", "🏆", "compete athlete practice win score team skill training medal fans", `
Soccer: goal kick pitch referee worldcup net feet
Basketball: hoop dribble dunk court tall net orange
Tennis: racket net serve court wimbledon love yellow
Golf: club hole green caddy swing par quiet
Swimming: pool laps goggles stroke dive water lanes
Boxing: gloves ring punch rounds knockout bell fight
Baseball: bat pitcher diamond homerun glove innings bases
Hockey: puck ice stick skates goalie rink fights
Skiing: snow slopes poles mountain lift winter downhill
Surfing: waves board beach ocean balance wax shark
Bowling: pins lane strike spare alley ball shoes
Football: touchdown quarterback helmet tackle field superbowl yards
Cycling: pedal wheels helmet tour race chain road
Archery: bow arrow target aim string quiver bullseye
Karate: belt kick chop dojo japan white fight
Skateboarding: ramp tricks wheels board ollie grind park
`),
  jobs: T("Jobs", "💼", "work career skill salary training busy expert shift helpful tools", `
Firefighter: hose flames truck ladder rescue siren brave
Doctor: patient stethoscope medicine hospital diagnose coat health
Chef: kitchen knife cook hat recipe restaurant taste
Pilot: plane cockpit flying captain sky uniform runway
Teacher: class lesson chalk homework students grades school
Police: badge arrest siren uniform law handcuffs patrol
Farmer: crops tractor harvest fields cows soil early
Dentist: teeth drill floss cavity chair mouth braces
Artist: paint brush canvas creative gallery sketch colors
Astronaut: space rocket moon suit orbit floating nasa
Barber: scissors haircut chair clippers shave beard mirror
Lifeguard: pool beach whistle rescue chair swim red
Magician: tricks wand hat rabbit cards illusion vanish
Plumber: pipes leak wrench toilet drain water sink
Lawyer: court judge case suit argue law contract
Photographer: camera lens flash pictures studio smile focus
`),
  things: T("Household", "🏠", "useful home daily common object indoors handy simple buy shelf", `
Toaster: bread crumbs breakfast heat pop slot kitchen
Pillow: sleep soft head bed feathers fluffy fight
Mirror: reflection glass face bathroom look shiny vain
Clock: time hands tick alarm wall hours numbers
Umbrella: rain open handle wet cover storm fold
Fridge: cold food door kitchen milk magnets freezer
Vacuum: suck dust carpet loud clean bag cord
Television: screen remote channels shows watch couch news
Toothbrush: teeth bristles morning paste clean mouth minty
Candle: wax flame wick scent light birthday melt
Scissors: cut sharp paper blades handles hair snip
Key: lock door metal ring lost open car
Blanket: warm cozy bed cover soft cold couch
Soap: bubbles wash hands clean slippery bath bar
Broom: sweep floor dust witch bristles handle clean
Lamp: light shade bulb switch desk bright bedside
`),
  nature: T("Nature", "🌿", "outdoors scenery earth wild natural view powerful beautiful travel photo", `
Volcano: lava erupt mountain ash hot magma island
Rainbow: colors rain sun arc gold seven sky
Tornado: spin wind funnel storm destroy twist kansas
Waterfall: cliff water falling mist river loud pool
Glacier: ice slow cold melting arctic huge blue
Jungle: vines humid trees monkeys dense green rain
Moon: night crater tide full orbit white astronaut
Thunder: loud storm lightning boom clouds rumble scary
Cave: dark bats rocks echo underground stalactite bear
River: flow water bank fish bridge current stream
Island: water palm alone sand tropical boat surrounded
Mountain: peak climb snow tall hike summit rocky
Forest: trees woods leaves deer hiking shade green
Snowflake: winter cold unique white crystal falling tiny
Sunset: orange evening horizon pretty sky dusk romantic
Earthquake: shake ground fault crack richter tremble damage
`),
  fantasy: T("Make-believe", "🐉", "story legend myth imaginary movie costume magical book fiction halloween", `
Dragon: fire wings scales hoard knight breathe fly
Wizard: wand spell beard hat magic robe staff
Vampire: blood fangs coffin night garlic bite cape
Mermaid: tail ocean singing fins scales sailor princess
Zombie: brains undead slow bite apocalypse moan rotten
Unicorn: horn rainbow horse magical white sparkle rare
Ghost: boo haunted sheet transparent spooky dead float
Pirate: ship treasure parrot eyepatch plank rum map
Robot: metal beep machine circuits future battery program
Alien: space ufo green planet invasion probe saucer
Werewolf: moon howl transform fur bite silver claws
Fairy: wings tiny dust wand magic tooth sparkle
Superhero: cape powers mask save villain city flying
Witch: broom cauldron potion cat spell hat green
Giant: huge tall beanstalk stomp club big ogre
Ninja: stealth black sword shadow japan stars silent
`),
};

export const TOPIC_IDS = Object.keys(TOPICS);
