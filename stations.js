/* =====================================================================
   BEHIND THE FACADE · CONTENT FILE
   ---------------------------------------------------------------------
   This is the only file you need to edit to change texts, photos,
   stations, stamps and the map. Everything else reads from here.

   Rules of thumb
   - Text goes between "quotes". If your text contains a " use \" instead.
   - Every entry in a list ends with a comma.
   - After saving, reload the page. If the page stays empty, you most
     likely broke a comma or a quote: open the browser console (F12)
     and it tells you the line number.
   - The full explanation with examples is on the page itself:
     open  organiser.html on your own computer (not published, see the guide)
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. GENERAL SETTINGS
   --------------------------------------------------------------------- */
const SITE = {
  // Name of the trail, shown at the top of every page.
  title: "Behind the Facade",

  // Small line above the title on the passport page.
  place: "A campus trail · Im Neuenheimer Feld, Heidelberg",

  // One or two sentences under the title on the passport page.
  intro: "Exhibits and research projects in the buildings EINC (European Institute for Neuromorphic Computing), IMSEAM (Institute for Molecular Systems Engineering and Advanced Materials), PI (Physikalisches Institut) and KIP (Kirchhoff-Institut für Physik) in Im Neuenheimer Feld.",

  // The public address of the website once it is online, ending in "/".
  // Example: "https://our-group.github.io/behind-the-facade/"
  // The QR codes are made from this address plus "#" plus the station id.
  // Leave it empty while you are still testing.
  url: "https://git-jac-wer.github.io/behind-the-facade/",

  // Text on the passport cover.
  passportName: "Research passport",

  // Shown when every stamp has been collected.
  completeText: "Passport complete. You have looked behind every facade.",

  // Optional: a picture of the real floor plan, e.g. "images/floorplan.png".
  // Leave empty to use the simple 3D model of the buildings. With a picture,
  // the stations are dots on it: "map" below gives x (0 = left, 100 = right)
  // and y (0 = top, 70 = bottom).
  floorplan: "",
};


/* ---------------------------------------------------------------------
   2. BUILDINGS
   Each building groups one or more stations. The list runs from left to
   right, as the buildings stand along the street (see the side view).
   id       short name used by the stations below (lowercase, no spaces)
   code     short name printed on the model and the map
   address  street address on campus
   name     full name of the institute
   floors   number of storeys, which sets the height in the 3D model
   map      footprint in the 3D model, on the same grid as the stations:
            x, y = back left corner (x 0–100 along the street,
            y 0–70 from the back towards the street),
            w = width along the street, d = depth
   --------------------------------------------------------------------- */
const BUILDINGS = [
  { id: "einc",   code: "EINC",   address: "INF 225a", name: "European Institute for Neuromorphic Computing",                     floors: 3, map: { x: 4,    y: 20, w: 13,   d: 26 } },
  { id: "imseam", code: "IMSEAM", address: "INF 225",  name: "Institute for Molecular Systems Engineering and Advanced Materials", floors: 3, map: { x: 17.8, y: 20, w: 17.2, d: 26 } },
  { id: "pi",     code: "PI",     address: "INF 226",  name: "Physikalisches Institut",                                           floors: 3, map: { x: 41,   y: 20, w: 23.2, d: 26 } },
  { id: "kip",    code: "KIP",    address: "INF 227",  name: "Kirchhoff-Institut für Physik",                                     floors: 3, map: { x: 70.4, y: 20, w: 24.6, d: 26 } },
];


/* ---------------------------------------------------------------------
   3. STATIONS
   One block per exhibit. The order here is the order of the route.

   id        the name in the QR link: website-address#id
             lowercase letters, digits and hyphens only.
             NEVER change it after the QR codes are printed.
   building  the id of a building from the list above
   title     headline on the station page
   teaser    one line shown under the title and on the map list
   draft     true shows a small "draft text" label on the page
   photos    list of photos; tapping the photo shows the next one.
             src = file in the images folder, caption = text under it
   sections  the explanation, as blocks of heading + text.
             An empty line inside text ("\n\n") starts a new paragraph.
   quiz      optional. Visitors must answer it correctly before they can
             collect the stamp. Two kinds:
             choice: options = list, answer = number of the correct option
                     (counting from 0)
             number: answer = the right number (type: "number")
             both:   explain = shown when right; hints = optional list,
                     visitors open them one by one
   widget    optional interactive add-on from widgets.js
   reveal    optional: "print" = the stamp is printed on screen and then
             tapped to collect, instead of a plain button
   stamp     how the stamp looks (see the guide page for a gallery):
             shape  "circle", "hexagon", "square" or "ticket"
             ink    colour of the stamp ink
             icon   "pendulum", "field", "detector", "prism",
                    "neuron", "printer" or "star"
             label  big word on the stamp (keep it short)
             image  optional: your own stamp picture, e.g.
                    "images/stamps/pendulum.png". Replaces the drawn stamp.
   map       position of the station's pin on the model (x 0–100 along the
             street, y 0–70 from back to front). The pin stands on the
             glass front of the building at that spot, so the closer y is
             to the front edge of the building, the closer it is to the
             hallway.
   --------------------------------------------------------------------- */
const STATIONS = [
  {
    id: "pendulum",
    building: "kip",
    title: "Foucault's pendulum",
    teaser: "A brass ball that proves the Earth is turning.",
    draft: true,
    photos: [
      { src: "images/pendulum-1.jpg", caption: "The ball swings over a ring of small pins." },
      { src: "images/pendulum-2.jpg", caption: "A moment later, on the other side of its swing." },
    ],
    sections: [
      { heading: "What you see",
        text: "A heavy brass ball hangs from a long wire and swings back and forth over a ring of small pins. Over the day the pins fall over one by one, although nobody pushes the pendulum sideways." },
      { heading: "What is going on",
        text: "The pendulum keeps swinging in the same direction in space. It is the Earth, with the floor and the pins on it, that turns underneath.\n\nIn Heidelberg the swing seems to turn by about 11 degrees per hour, clockwise seen from above. Léon Foucault first showed this in Paris in 1851." },
    ],
    widget: { type: "pendulumTimeline", pins: 48, latitude: 49.41 },
    // The number is checked against the real ring: the widget above uses 48.
    quiz: {
      type: "number",
      question: "How many pins are on the ring? Count them on the real pendulum.",
      answer: 48,
      hints: [
        "Start at one pin and count all the way round. Count in tens to keep track.",
        "The pins are evenly spaced, so you can count one quarter and multiply by four.",
      ],
      explain: "The ring has 48 pins, evenly spaced around the circle.",
    },
    stamp: { shape: "circle", ink: "#2447a6", icon: "pendulum", label: "Pendulum" },
    map: { x: 76, y: 36 },
  },

  {
    id: "vector-wall",
    building: "kip",
    title: "The arrow wall",
    teaser: "Dozens of little arrows, sometimes in order, sometimes not.",
    draft: true,
    photos: [
      { src: "images/vector-wall-ordered.jpg", caption: "Ordered: the arrows follow one pattern." },
      { src: "images/vector-wall-random.jpg",  caption: "Disordered: every arrow points its own way." },
    ],
    sections: [
      { heading: "What you see",
        text: "Metal arrows sit on a glass pane, each free to turn. Sometimes they form neat swirls, sometimes they point in every direction." },
      { heading: "What it could stand for",
        text: "Physicists draw arrows like these for fields, and for the tiny magnets (spins) inside atoms. When the spins in a material line up, the material is a magnet. When heat jumbles them, the magnetism is gone.\n\n[To check: what the exhibit is meant to show. Ask at the KIP.]" },
    ],
    stamp: { shape: "hexagon", ink: "#1f7a55", icon: "field", label: "Arrows" },
    map: { x: 90, y: 43 },
  },

  {
    id: "alice",
    building: "pi",
    title: "ALICE: a detector for the primordial soup",
    teaser: "A cut-open model of one of the big detectors at CERN.",
    draft: true,
    photos: [
      { src: "images/alice-model.jpg",  caption: "Scale model of the ALICE detector. The numbers mark its parts." },
      { src: "images/alice-poster.jpg", caption: "The poster next to it: parts of ALICE built and tested in Heidelberg." },
    ],
    sections: [
      { heading: "What you see",
        text: "A cut-open scale model of ALICE, one of the four large detectors at CERN's Large Hadron Collider near Geneva. The real detector is as tall as a five-storey house." },
      { heading: "What it is for",
        text: "At the collider, lead nuclei crash into each other. For a tiny moment they form a quark-gluon plasma, the hot 'primordial soup' that filled the universe a few microseconds after the Big Bang. ALICE tracks the thousands of particles that fly out of each collision.\n\nThe poster shows parts of the detector that were tested and assembled in Heidelberg." },
    ],
    widget: { type: "collisionVideo", src: "videos/alice-collision.mp4", credit: "Video: CERN", creditLink: "https://videos.cern.ch/record/2298975" },
    quiz: {
      question: "How heavy is the real ALICE detector?",
      options: ["About 10 tonnes", "About 1,000 tonnes", "About 10,000 tonnes", "About 100,000 tonnes"],
      answer: 2,
      explain: "About 10,000 tonnes, roughly as heavy as the Eiffel Tower. It is 26 m long, 16 m high and 16 m wide.",
      hints: [
        "A car weighs about 1.5 tonnes. Think how many cars the detector would weigh.",
        "Compare it with a famous tower in Paris.",
      ],
    },
    stamp: { shape: "square", ink: "#b0262c", icon: "detector", label: "ALICE" },
    map: { x: 46, y: 40 },
  },

  {
    id: "spectroscope",
    building: "pi",
    title: "Kirchhoff and Bunsen's spectroscope",
    teaser: "The instrument that reads the fingerprints of light.",
    draft: true,
    photos: [
      { src: "images/spectroscope.jpg",      caption: "Prism, telescopes and a small burner." },
      { src: "images/spectroscope-case.jpg", caption: "More historic instruments in the display case." },
    ],
    sections: [
      { heading: "What you see",
        text: "A wooden box with a glass prism and brass telescopes, next to a small gas burner. Around 1860, Gustav Kirchhoff and Robert Bunsen used an instrument like this here in Heidelberg." },
      { heading: "Fingerprints of light",
        text: "Put a substance into the flame and the prism splits its light into colours. Every chemical element glows in its own pattern of coloured lines. This way the two discovered new elements: caesium and rubidium.\n\nThe same idea is still used today. The DOAS telescope in this building sends light across Heidelberg and reads the gases in the air from the colours that are missing. Kirchhoff's bust stands next door, in the institute named after him." },
    ],
    widget: { type: "spectroscopeBuild" },
    stamp: { shape: "circle", ink: "#6a3e9e", icon: "prism", label: "Spectrum" },
    map: { x: 60, y: 42 },
  },

  {
    id: "neurons",
    building: "einc",
    title: "A glowing piece of brain",
    teaser: "Model nerve cells that flash like the real ones signal.",
    draft: true,
    photos: [],
    sections: [
      { heading: "What you see",
        text: "A clear cylinder full of white, branching shapes. Each one is a model of a nerve cell (a neuron), and small lights flash on and off between them." },
      { heading: "What is going on",
        text: "The flashes stand for the short electrical pulses, called spikes, that neurons use to talk to each other. At the EINC, researchers build computer chips that work with spikes too. Heidelberg's BrainScaleS chips run such networks about a thousand times faster than a real brain." },
      { heading: "How many?",
        text: "A human brain has about 86 billion neurons, and each one can connect to thousands of others.\n\nA modern computer chip has billions of transistors. A transistor is a tiny switch. A neuron is a living cell with its own electrical signals, and it works in a very different way." },
      { heading: "Did you know?",
        text: "The fastest signals in your nerves travel at about 100 metres per second. Light is about three million times faster." },
    ],
    widget: { type: "neuronCube" },
    stamp: { shape: "ticket", ink: "#c0306f", icon: "neuron", label: "Neurons" },
    map: { x: 10, y: 39 },
  },

  {
    id: "printer",
    building: "imseam",
    title: "Printing matter to order",
    teaser: "From a desktop 3D printer to structures smaller than a hair.",
    draft: true,
    photos: [
      { src: "images/printer.jpg", caption: "A desktop 3D printer with plastic filament." },
    ],
    sections: [
      { heading: "What you see",
        text: "A desktop 3D printer. It melts a plastic wire and builds an object layer by layer, each layer a fraction of a millimetre thick." },
      { heading: "The research",
        text: "Researchers from Heidelberg and Karlsruhe (KIT) print much smaller things. A focused laser beam hardens a liquid only at its focus point, so they can draw structures finer than a thousandth of a millimetre, for example new materials and tiny optics.\n\n[To check: which building the exhibit is in, and the details of the research.]" },
    ],
    reveal: "print",
    stamp: { shape: "hexagon", ink: "#b5561b", icon: "printer", label: "3D Print" },
    map: { x: 26, y: 39 },
  },
];
