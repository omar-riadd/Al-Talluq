// Every project of the establishment.
//
// Source of the list: the client's approved PDF "مشروعات المؤسسة خلال الأعوام السابقة" (39 completed
// projects; `n` is the row number in it) plus the two projects under construction.
//
// Rules for this file:
// - Titles, clients and status come from that list. Only spelling is normalised.
// - `year`, `place` and `scope` are filled in only where an award letter or contract in the client's
//   profile states them. Unknown stays out: never guess.
// - Contract values, letter numbers and names of people are never stored here. This repo is public.

/** Regions: key -> [Arabic, English] */
export const regions = {
  dhofar: ["محافظة ظفار", "Dhofar"],
  muscat: ["محافظة مسقط", "Muscat"],
  "north-batinah": ["محافظة شمال الباطنة", "North Al Batinah"],
  "south-sharqiyah": ["محافظة جنوب الشرقية", "South Al Sharqiyah"],
  wusta: ["محافظة الوسطى", "Al Wusta"],
};

/** Clients, named the way the client's own list names them. */
export const clients = {
  "dhofar-municipality": ["بلدية ظفار", "Dhofar Municipality"],
  "muscat-municipality": ["بلدية مسقط", "Muscat Municipality"],
  "dhofar-governor": ["مكتب محافظ ظفار", "Office of the Governor of Dhofar"],
  agriculture: ["وزارة الزراعة والثروة السمكية", "Ministry of Agriculture and Fisheries"],
  education: ["وزارة التربية والتعليم", "Ministry of Education"],
  environment: ["هيئة البيئة", "Environment Authority"],
  "sohar-municipality": ["بلدية صحار", "Sohar Municipality"],
  "north-batinah-municipality": ["بلدية شمال الباطنة", "North Al Batinah Municipality"],
  "wusta-municipality": ["بلدية الوسطى", "Al Wusta Municipality"],
  housing: ["وزارة الإسكان", "Ministry of Housing"],
  tourism: ["وزارة السياحة", "Ministry of Tourism"],
  health: ["وزارة الصحة", "Ministry of Health"],
  social: [
    "المديرية العامة للتنمية الاجتماعية",
    "Directorate General of Social Development",
  ],
  crafts: ["الهيئة العامة للصناعات الحرفية", "Public Authority for Craft Industries"],
};

export const ongoing = [
  {
    id: "sadah-wali-residence",
    status: "ongoing",
    client: "dhofar-governor",
    service: "buildings",
    region: "dhofar",
    place: ["ولاية سدح", "Wilayat of Sadah"],
    title: ["إنشاء سكن والي ولاية سدح", "Wali's Residence, Wilayat of Sadah"],
    lead: [
      "مبنى خرساني من دورين قيد الإنشاء في ولاية سدح لصالح مكتب محافظ ظفار.",
      "A two-storey concrete building under construction in Sadah for the Office of the Governor of Dhofar.",
    ],
    facts: [
      [
        ["الاستشاري", "Consultant"],
        [
          "المديرية العامة للشؤون الإدارية والمالية",
          "General Directorate of Administrative and Financial Affairs",
        ],
      ],
    ],
    stage: [
      "تُظهر صور ديسمبر 2026 الهيكل الخرساني قائماً على دورين، وبلاطات مصبوبة، وجدران الطابوق ترتفع في الدور الأرضي.",
      "Photos from December 2026 show the concrete frame standing on two floors, slabs cast, and block walls going up on the ground floor.",
    ],
    cover: "sadah-frame",
    homePhoto: "sadah-pump",
    steps: [
      {
        title: ["الهيكل الخرساني", "Concrete frame"],
        photos: ["sadah-frame", "sadah-sunrise", "sadah-side", "sadah-evening"],
      },
      {
        title: ["صب الخرسانة ومعالجتها", "Casting and curing concrete"],
        photos: ["sadah-pump", "sadah-slab-day", "sadah-slab-curing", "sadah-slab-night"],
      },
      {
        title: ["توريد الطابوق", "Block delivery"],
        photos: ["sadah-truck", "sadah-blocks"],
      },
      {
        title: ["بناء الجدران", "Building the walls"],
        date: "2026-12-15",
        photos: ["sadah-walls-a", "sadah-walls-b", "sadah-walls-c", "sadah-corner"],
      },
    ],
    sign: "sadah-sign",
  },
  {
    id: "khoudh-commercial-area",
    status: "ongoing",
    client: "muscat-municipality",
    service: "neighbourhoods",
    region: "muscat",
    place: ["ولاية السيب، الخوض السادسة", "Al Khoudh 6, Wilayat of Seeb"],
    title: [
      "تطوير وتجميل المنطقة التجارية بالسيب (الخوض السادسة)",
      "Seeb Commercial Area Upgrade (Al Khoudh 6)",
    ],
    lead: [
      "أرصفة وإنترلوك وكربستون ومساحات مشاة جديدة أمام المحلات في الخوض السادسة، لصالح بلدية مسقط.",
      "New pavements, interlock, kerbs and walking areas in front of the shops of Al Khoudh 6, for Muscat Municipality.",
    ],
    facts: [
      [
        ["الجهة المشرفة", "Supervised by"],
        [
          "المديرية العامة لبلدية مسقط بالسيب",
          "General Directorate of Muscat Municipality in Seeb",
        ],
      ],
    ],
    stage: [
      "العمل يسير شارعاً بعد شارع: تجهيز التربة، ثم الكربستون، ثم الرصف.",
      "Work moves strip by strip: ground preparation, then kerbs, then paving.",
    ],
    diaryNote: [
      "التواريخ مأخوذة من ختم الكاميرا على الصور نفسها.",
      "The dates come from the camera stamp on the photos themselves.",
    ],
    cover: "khoudh-paving-done",
    steps: [
      {
        date: "2026-12-05",
        title: ["تجهيز الأرض ووصول البلاط", "Ground prepared, pavers arrive"],
        photos: ["khoudh-ground", "khoudh-delivery"],
      },
      {
        date: "2026-12-07",
        title: ["تفريغ البلاط في الموقع", "Unloading the pavers"],
        photos: ["khoudh-pallets", "khoudh-unloading"],
      },
      {
        date: "2026-12-08",
        title: ["مساحة اكتمل رصفها", "A finished strip of paving"],
        photos: ["khoudh-paving-done"],
      },
      {
        date: "2026-12-16",
        title: ["استكمال الرصف", "Finishing the paving"],
        photos: ["khoudh-sanding"],
      },
      {
        date: "2026-12-19",
        title: ["تركيب الكربستون", "Setting the kerbstones"],
        photos: ["khoudh-kerb"],
      },
      {
        date: "2026-12-27",
        title: ["رصف مقطع جديد", "Paving the next section"],
        photos: ["khoudh-crane"],
      },
      {
        date: "2026-12-28",
        title: ["الممر أمام المحلات", "The walkway in front of the shops"],
        photos: ["khoudh-walkway"],
      },
      {
        title: ["أعمال أخرى في الموقع", "Also on site"],
        photos: ["khoudh-bed", "khoudh-chamber-open", "khoudh-chamber-slab"],
      },
    ],
  },
];

const done = (n, id, client, service, region, title, extra = {}) => ({
  n,
  id,
  status: "completed",
  client,
  service,
  region,
  title,
  ...extra,
});

export const completed = [
  done(1, "fisheries-department-salalah", "agriculture", "buildings", "dhofar", [
    "تأهيل وصيانة مقر دائرة التنمية السمكية بصلالة (الدهاريز)",
    "Rehabilitation of the Fisheries Development Department, Salalah (Ad Dahariz)",
  ], { year: 2018, place: ["صلالة، الدهاريز", "Ad Dahariz, Salalah"] }),
  done(2, "zakhar-school", "education", "buildings", "dhofar", [
    "إنشاء واستكمال مدرسة زخر",
    "Construction and Completion of Zakhar School",
  ], {
    year: 2019,
    scope: [
      "مختبر علوم ومختبر حاسوب وقاعة متعددة الأغراض وغرفة أنشطة و4 فصول ومرافق.",
      "Science and computer labs, a multi-purpose hall, an activity room, 4 classrooms and facilities.",
    ],
  }),
  done(3, "western-roads-interlock", "dhofar-municipality", "roads", "dhofar", [
    "توريد وتركيب بلاط متشابك (إنترلوك) على الطرق الغربية",
    "Interlock Paving on the Western Roads",
  ]),
  done(4, "recreation-centre-interlock", "dhofar-municipality", "roads", "dhofar", [
    "إزالة الغطاء العشبي القديم وتركيب إنترلوك بمركز البلدية الترفيهي",
    "Old Turf Removal and Interlock at the Municipal Recreation Centre",
  ], { year: 2018 }),
  done(5, "housing-units", "housing", "neighbourhoods", null, [
    "إنشاء وحدات سكنية",
    "Construction of Housing Units",
  ]),
  done(6, "sur-fishing-port-walkway", "agriculture", "neighbourhoods", "south-sharqiyah", [
    "تطوير الممشى بميناء الصيد البحري بولاية صور",
    "Walkway at the Sur Fishing Port",
  ], { year: 2021, place: ["ولاية صور", "Wilayat of Sur"] }),
  done(7, "sahal-hamran-housing", "tourism", "neighbourhoods", "dhofar", [
    "أعمال بناء بمشروع إنشاء وحدات سكنية بسهل حمران",
    "Building Works for the Sahal Hamran Housing Project",
  ], { place: ["سهل حمران", "Sahal Hamran"] }),
  done(8, "ghado-school-classrooms", "education", "buildings", "dhofar", [
    "إنشاء 4 فصول بمدرسة غدو للتعليم الأساسي",
    "Four Classrooms at Ghado Basic Education School",
  ], { place: ["غدو", "Ghado"] }),
  done(9, "mirbat-fish-market", "agriculture", "buildings", "dhofar", [
    "تأهيل وصيانة سوق الأسماك بميناء الصيد بمرباط",
    "Rehabilitation of the Fish Market, Mirbat Fishing Port",
  ], { place: ["ولاية مرباط", "Wilayat of Mirbat"] }),
  done(10, "parthenium-control-2023", "dhofar-municipality", "landscaping", "dhofar", [
    "توفير 55 عاملاً لمكافحة نبتة البارثنيوم",
    "55 Workers for Parthenium Weed Control",
  ], {
    year: 2023,
    place: ["ولاية ضلكوت", "Wilayat of Dhalkut"],
    scope: ["عمل ميداني لمدة أربعة أشهر.", "Four months of field work."],
  }),
  done(11, "parthenium-control-2024", "dhofar-municipality", "landscaping", "dhofar", [
    "توفير 55 عاملاً لمكافحة نبتة البارثنيوم",
    "55 Workers for Parthenium Weed Control",
  ], {
    year: 2024,
    place: ["ولاية ضلكوت", "Wilayat of Dhalkut"],
    scope: ["عمل ميداني لمدة خمسة أشهر.", "Five months of field work."],
  }),
  done(12, "parthenium-control-2025", "dhofar-municipality", "landscaping", "dhofar", [
    "توفير 32 عاملاً لمكافحة نبتة البارثنيوم",
    "32 Workers for Parthenium Weed Control",
  ], {
    year: 2025,
    place: ["ولاية ضلكوت", "Wilayat of Dhalkut"],
    scope: ["عمل ميداني لمدة أربعة أشهر.", "Four months of field work."],
  }),
  done(13, "al-ebdaa-school-saham", "education", "buildings", "north-batinah", [
    "صيانة مدرسة الإبداع بولاية صحم",
    "Maintenance of Al Ebdaa School, Saham",
  ], { year: 2021, place: ["ولاية صحم", "Wilayat of Saham"] }),
  done(14, "raysut-fish-market", "agriculture", "buildings", "dhofar", [
    "تأهيل وصيانة سوق الأسماك بميناء الصيد بريسوت",
    "Rehabilitation of the Fish Market, Raysut Fishing Port",
  ], { year: 2020, place: ["صلالة، ريسوت", "Raysut, Salalah"] }),
  done(15, "salalah-park-walkway", "dhofar-municipality", "neighbourhoods", "dhofar", [
    "إزالة السور وإنشاء ممشى في حديقة صلالة",
    "Wall Removal and New Walkway, Salalah Park",
  ], { year: 2022, place: ["صلالة", "Salalah"] }),
  done(16, "sohar-planting-zone-d", "sohar-municipality", "landscaping", "north-batinah", [
    "تشغيل وصيانة منطقة التشجير (د) بصحار",
    "Operation and Maintenance of Planting Zone D, Sohar",
  ], {
    year: 2020,
    place: ["ولاية صحار", "Wilayat of Sohar"],
    scope: ["تشغيل وصيانة لمدة سنة كاملة.", "One full year of operation and maintenance."],
  }),
  done(17, "salalah-planting-zone-10", "dhofar-municipality", "landscaping", "dhofar", [
    "تشغيل وصيانة منطقة التشجير رقم (10) بصلالة",
    "Operation and Maintenance of Planting Zone 10, Salalah",
  ], {
    year: 2021,
    place: ["صلالة", "Salalah"],
    scope: ["تشغيل وصيانة لمدة سنة كاملة.", "One full year of operation and maintenance."],
  }),
  done(18, "zawiyah-stormwater", "dhofar-municipality", "infrastructure", "dhofar", [
    "ربط تجمع مياه الأمطار بالزاوية بشبكة تصريف مياه الأمطار",
    "Al Zawiyah Stormwater Connection to the Drainage Network",
  ], {
    year: 2021,
    place: ["صلالة، الزاوية", "Al Zawiyah, Salalah"],
    scope: [
      "الربط بشبكة التصريف القائمة في شارع 23 يوليو.",
      "Connected to the existing drainage network on 23 July Street.",
    ],
  }),
  done(19, "raysut-mughsayl-cleaning", "dhofar-municipality", "neighbourhoods", "dhofar", [
    "خدمات النظافة العامة في الأحياء السكنية بريسوت والمغسيل",
    "Public Cleaning, Raysut and Al Mughsayl Residential Areas",
  ], {
    year: 2019,
    place: ["صلالة، ريسوت والمغسيل", "Raysut and Al Mughsayl, Salalah"],
    scope: [
      "الأحياء السكنية والشوارع والشواطئ والعيون المائية، لمدة سنة.",
      "Residential areas, streets, beaches and springs, for one year.",
    ],
  }),
  done(20, "al-wafa-hydrotherapy", "social", "buildings", "dhofar", [
    "صيانة صالة العلاج المائي بمركز الوفاء لتأهيل الأشخاص ذوي الإعاقة",
    "Hydrotherapy Hall Maintenance, Al Wafa Centre for Persons with Disabilities",
  ], { year: 2022 }),
  done(21, "mughsayl-beach-cleanup", "dhofar-municipality", "neighbourhoods", "dhofar", [
    "تنظيف شاطئ المغسيل بصلالة من مخلفات الأنواء المناخية",
    "Storm Debris Cleanup, Al Mughsayl Beach",
  ], { year: 2020, place: ["صلالة، المغسيل", "Al Mughsayl, Salalah"] }),
  done(22, "craft-authority-cleaning", "crafts", "neighbourhoods", "dhofar", [
    "خدمات النظافة العامة لمباني الهيئة العامة للصناعات الحرفية",
    "Cleaning of the Craft Industries Authority Buildings",
  ], {
    year: 2019,
    scope: [
      "المبنى الإداري و6 مراكز حرفية في ولايات ظفار، لمدة سنة.",
      "The administration building and 6 craft centres across Dhofar, for one year.",
    ],
  }),
  done(23, "new-salalah-cleaning", "dhofar-municipality", "neighbourhoods", "dhofar", [
    "خدمات النظافة العامة في الأحياء السكنية بصلالة الجديدة",
    "Public Cleaning, New Salalah Residential Areas",
  ], {
    year: 2017,
    place: ["صلالة الجديدة", "New Salalah"],
    scope: ["عقد لمدة سنة كاملة.", "A full-year contract."],
  }),
  done(24, "mesquite-itin-qaftoot", "agriculture", "landscaping", "dhofar", [
    "إزالة أشجار المسكيت من إتين إلى قفطوت",
    "Mesquite Tree Removal, Itin to Qaftoot",
  ], { year: 2023, place: ["إتين – قفطوت", "Itin to Qaftoot"] }),
  done(25, "mesquite-taqah-mamurah", "agriculture", "landscaping", "dhofar", [
    "إزالة أشجار المسكيت من ولاية طاقة إلى المعمورة",
    "Mesquite Tree Removal, Taqah to Al Mamurah",
  ], { year: 2023, place: ["طاقة – المعمورة", "Taqah to Al Mamurah"] }),
  done(26, "national-immunisation-workers", "agriculture", "supplies", "dhofar", [
    "توفير عمال للمشروع الوطني للتحصين",
    "Workers for the National Immunisation Project",
  ], {
    year: 2021,
    scope: ["27 عاملاً لمدة خمسة أشهر.", "27 workers for five months."],
  }),
  done(27, "bahr-al-arab-school-duqm", "education", "buildings", "wusta", [
    "صيانة مدرسة بحر العرب بولاية الدقم",
    "Maintenance of Bahr Al Arab School, Duqm",
  ], { year: 2020, place: ["ولاية الدقم", "Wilayat of Duqm"] }),
  done(28, "awqad-health-centre", "health", "buildings", "dhofar", [
    "توسعة مركز عوقد الصحي",
    "Extension of Awqad Health Centre",
  ], { place: ["صلالة، عوقد", "Awqad, Salalah"] }),
  done(29, "shinas-gardening", "north-batinah-municipality", "landscaping", "north-batinah", [
    "خدمات الصيانة السنوية لأعمال البستنة بولاية شناص",
    "Annual Gardening Maintenance, Shinas",
  ], { place: ["ولاية شناص", "Wilayat of Shinas"] }),
  done(30, "cleaning-zones-1-2", "dhofar-municipality", "neighbourhoods", "dhofar", [
    "خدمات النظافة العامة في الأحياء السكنية بالمنطقة 1 والمنطقة 2",
    "Public Cleaning, Residential Zones 1 and 2",
  ]),
  done(31, "itin-events-fence", "dhofar-municipality", "infrastructure", "dhofar", [
    "تسوير موقع فعاليات إتين",
    "Fencing of the Itin Events Site",
  ], { place: ["إتين", "Itin"] }),
  done(32, "tree-planting-pits", "environment", "landscaping", null, [
    "عمل حفر وردمها بالتربة الزراعية وزراعتها بالأشجار",
    "Digging, Soil Filling and Tree Planting",
  ]),
  done(33, "green-belt-taqah", "environment", "landscaping", "dhofar", [
    "إنشاء مسورات الحزام الأخضر بولاية طاقة",
    "Green Belt Enclosures, Taqah",
  ], {
    year: 2021,
    place: ["ولاية طاقة", "Wilayat of Taqah"],
    scope: ["خمسة مواقع.", "Five sites."],
  }),
  done(34, "green-belt-mirbat", "environment", "landscaping", "dhofar", [
    "إنشاء مسورات الحزام الأخضر بولاية مرباط",
    "Green Belt Enclosures, Mirbat",
  ], {
    year: 2021,
    place: ["ولاية مرباط", "Wilayat of Mirbat"],
    scope: ["أربعة مواقع.", "Four sites."],
  }),
  done(35, "mirbat-winter-market-interlock", "dhofar-municipality", "roads", "dhofar", [
    "تركيب إنترلوك في مشروع الأسواق الشتوية بمرباط",
    "Interlock Paving for the Winter Markets, Mirbat",
  ], { year: 2020, place: ["ولاية مرباط", "Wilayat of Mirbat"] }),
  done(36, "wusta-rest-house", "wusta-municipality", "buildings", "wusta", [
    "تأهيل مبنى الاستراحة ببلدية الوسطى",
    "Rehabilitation of the Al Wusta Municipality Rest House",
  ], { scope: ["الأعمال الخارجية للمبنى.", "External works of the building."] }),
  done(37, "zakhar-school-facilities", "education", "buildings", "dhofar", [
    "إنشاء مقصف وغرفة حارس وملعب ثلاثي وغرفتين للإدارة بمدرسة زخر",
    "Canteen, Guard Room, Sports Court and Two Offices at Zakhar School",
  ]),
  done(38, "sohar-gardening", "sohar-municipality", "landscaping", "north-batinah", [
    "خدمات الصيانة السنوية لأعمال البستنة بولاية صحار",
    "Annual Gardening Maintenance, Sohar",
  ], { place: ["ولاية صحار", "Wilayat of Sohar"] }),
  done(39, "cyclone-repairs-wall", "dhofar-municipality", "infrastructure", "dhofar", [
    "صيانة آثار الإعصار وبناء سور",
    "Cyclone Damage Repairs and Boundary Wall",
  ]),
];

export const projects = [...ongoing, ...completed];
