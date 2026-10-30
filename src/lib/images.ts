/** Curated Unsplash photography used across the marketing site and demo courses. */
const u = (id: string, w = 1200) => `https://images.unsplash.com/${id}?w=${w}&q=75&auto=format&fit=crop`;

export const IMAGES = {
  heroStudents: u("photo-1522202176988-66273c2fd55f"),
  graduation: u("photo-1541339907198-e08756dedf3f"),
  collegeStudents: u("photo-1571260899304-425eee4c7efc"),
  schoolKids: u("photo-1588072432836-e10032774350"),
  schoolClass: u("photo-1509062522246-3755977927d7"),
  campus: u("photo-1562774053-701939374585"),
  lectureHall: u("photo-1606761568499-6d2451b23c66"),
  seminar: u("photo-1524178232363-1fb2b075b655"),
  library: u("photo-1498243691581-b145c3f54a5a"),
  libraryAisle: u("photo-1427504494785-3a9ca7044f45"),
  studying: u("photo-1434030216411-0b793f4b4173"),
  focus: u("photo-1513258496099-48168024aec0"),
  coding: u("photo-1517694712202-14dd9538aa97"),
  codeDark: u("photo-1555066931-4365d14bab8c"),
  ux: u("photo-1561070791-2526d30994b5"),
  analytics: u("photo-1551288049-bebda4e38f71"),
  math: u("photo-1635070041078-e363dbe005cb"),
  science: u("photo-1532094349884-543bc11b234d"),
  books: u("photo-1497633762265-9d179a990aa6"),
  appleBooks: u("photo-1503676260728-1c00da094a0b"),
  coworking: u("photo-1531482615713-2afd69097998"),
};

export const PORTRAITS = {
  sara: "https://randomuser.me/api/portraits/women/44.jpg",
  omar: "https://randomuser.me/api/portraits/men/32.jpg",
  hina: "https://randomuser.me/api/portraits/women/68.jpg",
  parent: "https://randomuser.me/api/portraits/men/75.jpg",
  admin: "https://randomuser.me/api/portraits/women/12.jpg",
  student2: "https://randomuser.me/api/portraits/men/46.jpg",
};

export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
