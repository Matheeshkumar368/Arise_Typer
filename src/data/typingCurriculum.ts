export interface CourseLesson {
  id: string;
  order: number;
  unit: number;
  unitTitle: string;
  title: string;
  newKeys: string[];
  unlockedKeys: string[];
  fingerTip: string;
  targetWpm: number;
  isolationSeeds: string[];
  customWords: string[];
}

export const COURSE_UNITS = [
  { id: 1, title: 'Unit 1: Home Row (a s d f j k l ;)' },
  { id: 2, title: 'Unit 2: Center Reach & Vowels (g h e i)' },
  { id: 3, title: 'Unit 3: Top Row (r u t y w o q p)' },
  { id: 4, title: 'Unit 4: Bottom Row (c m v n x z b , . /)' },
  { id: 5, title: 'Unit 5: Capitals, Numbers & Fluency' },
];

// Master vocabulary filtered strictly per lesson's unlockedKeys so no unlearned letter appears
const VOCAB_BANK = [
  'as', 'ad', 'lad', 'sad', 'dad', 'fad', 'ask', 'all', 'fall', 'flask', 'salad', 'add', 'lass',
  'glad', 'gag', 'flag', 'glass', 'lag', 'jag', 'sag', 'hash', 'half', 'hall', 'dash', 'flash',
  'lash', 'gash', 'shag', 'feel', 'seed', 'feed', 'heed', 'keel', 'leaf', 'shelf', 'lake', 'jade',
  'safe', 'sale', 'seal', 'head', 'lead', 'held', 'sled', 'heel', 'else', 'less', 'like', 'side',
  'hide', 'hill', 'skill', 'fill', 'silk', 'kid', 'lid', 'did', 'said', 'sail', 'fail', 'jail',
  'fish', 'dish', 'wish', 'shield', 'field', 'idle', 'life', 'file', 'isle', 'read', 'fire',
  'ride', 'rider', 'rail', 'dark', 'sharp', 'jar', 'far', 'ear', 'fear', 'dear', 'gear', 'hear',
  'real', 'red', 'her', 'sir', 'air', 'fair', 'hair', 'rise', 'risk', 'free', 'reef', 'full',
  'dusk', 'rush', 'fluid', 'surge', 'guild', 'fuse', 'rule', 'fuel', 'sure', 'pure', 'lure',
  'use', 'used', 'user', 'just', 'dust', 'rust', 'furl', 'hurl', 'curl', 'fast', 'start',
  'light', 'target', 'strike', 'test', 'rest', 'first', 'still', 'star', 'list', 'task', 'rate',
  'late', 'gate', 'date', 'heat', 'seat', 'east', 'west', 'last', 'true', 'trust', 'suit',
  'day', 'sky', 'stay', 'rally', 'style', 'key', 'yes', 'yet', 'eye', 'easy', 'lady', 'july',
  'yard', 'year', 'early', 'ready', 'study', 'duty', 'fury', 'tiny', 'word', 'walk', 'wind',
  'water', 'swift', 'world', 'wait', 'wake', 'week', 'wild', 'wish', 'wise', 'west', 'ware',
  'wear', 'away', 'wide', 'will', 'well', 'wall', 'look', 'gold', 'flow', 'solid', 'orbit',
  'shadow', 'hold', 'fold', 'cold', 'old', 'good', 'food', 'wood', 'work', 'door', 'floor',
  'story', 'short', 'sport', 'force', 'order', 'quit', 'quill', 'quest', 'equal', 'squad',
  'liquid', 'quiet', 'quick', 'quite', 'quote', 'aqua', 'quiz', 'play', 'spark', 'power',
  'pilot', 'pulse', 'script', 'deep', 'keep', 'step', 'stop', 'ship', 'shop', 'hope', 'rope',
  'drop', 'crop', 'open', 'speed', 'press', 'paper', 'space', 'speed', 'type', 'typed', 'code',
  'craft', 'scale', 'clear', 'focus', 'core', 'card', 'care', 'case', 'cast', 'class', 'close',
  'cloud', 'clock', 'clean', 'color', 'cycle', 'track', 'place', 'piece', 'price', 'master',
  'storm', 'frame', 'aim', 'music', 'make', 'made', 'mode', 'most', 'more', 'move', 'team',
  'time', 'form', 'firm', 'home', 'some', 'same', 'game', 'name', 'mark', 'small', 'smart',
  'smile', 'save', 'wave', 'drive', 'voice', 'victory', 'view', 'very', 'vast', 'move', 'live',
  'give', 'five', 'have', 'love', 'over', 'ever', 'river', 'silver', 'value', 'level', 'cover',
  'land', 'mind', 'learn', 'crown', 'horizon', 'need', 'near', 'next', 'name', 'note', 'line',
  'fine', 'mine', 'nine', 'once', 'open', 'turn', 'rain', 'train', 'grain', 'plain', 'sound',
  'round', 'found', 'point', 'print', 'send', 'hand', 'kind', 'axis', 'pixel', 'index',
  'matrix', 'text', 'extra', 'exact', 'exit', 'fix', 'mix', 'six', 'box', 'fox', 'wax', 'tax',
  'relax', 'reflex', 'zero', 'zone', 'blaze', 'zenith', 'puzzle', 'zoom', 'size', 'maze',
  'gaze', 'haze', 'fizz', 'jazz', 'quiz', 'prize', 'freeze', 'breeze', 'bold', 'build',
  'blade', 'amber', 'bridge', 'base', 'best', 'back', 'book', 'bank', 'band', 'beat', 'belt',
  'able', 'table', 'cable', 'black', 'block', 'bright', 'brisk', 'orbit', 'robot', 'habit',
];

export const TYPING_COURSES: CourseLesson[] = [
  // UNIT 1: HOME ROW
  {
    id: 'u1-fj',
    order: 1,
    unit: 1,
    unitTitle: 'Unit 1: Home Row (a s d f j k l ;)',
    title: 'Index Anchors: F & J',
    newKeys: ['f', 'j'],
    unlockedKeys: ['f', 'j'],
    fingerTip: 'Rest your Left Index on F and Right Index on J (feel the tactile bumps).',
    targetWpm: 18,
    isolationSeeds: ['fff jjj', 'fjf jfj', 'ffjj jjff', 'f j f j'],
    customWords: ['fj', 'jf', 'ffj', 'jjf', 'fjf', 'jfj', 'ffjj', 'fjfj'],
  },
  {
    id: 'u1-dk',
    order: 2,
    unit: 1,
    unitTitle: 'Unit 1: Home Row (a s d f j k l ;)',
    title: 'Middle Fingers: + D & K',
    newKeys: ['d', 'k'],
    unlockedKeys: ['f', 'j', 'd', 'k'],
    fingerTip: 'Use Left Middle for D and Right Middle for K while keeping F and J anchored.',
    targetWpm: 20,
    isolationSeeds: ['ddd kkk', 'dkd kdk', 'df jk', 'fd kj'],
    customWords: ['df', 'jk', 'dk', 'kd', 'dfj', 'kdf', 'fdk', 'jkd', 'ffdd', 'kkjj'],
  },
  {
    id: 'u1-sl',
    order: 3,
    unit: 1,
    unitTitle: 'Unit 1: Home Row (a s d f j k l ;)',
    title: 'Ring Fingers: + S & L',
    newKeys: ['s', 'l'],
    unlockedKeys: ['f', 'j', 'd', 'k', 's', 'l'],
    fingerTip: 'Left Ring presses S and Right Ring presses L. Keep wrists relaxed and level.',
    targetWpm: 22,
    isolationSeeds: ['sss lll', 'sls lsl', 'sdf jkl', 'sl dk fj'],
    customWords: ['sf', 'sl', 'ls', 'll', 'ss', 'sdf', 'jkl', 'fll', 'sld', 'kls'],
  },
  {
    id: 'u1-asemi',
    order: 4,
    unit: 1,
    unitTitle: 'Unit 1: Home Row (a s d f j k l ;)',
    title: 'Pinky Anchors: + A & ;',
    newKeys: ['a', ';'],
    unlockedKeys: ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'],
    fingerTip: 'Left Pinky taps A and Right Pinky taps ; to complete the classic asdf jkl; home row.',
    targetWpm: 24,
    isolationSeeds: ['asdf jkl;', 'aaa ;;;', 'a;s; d;f;', 'asdf; jkl;'],
    customWords: ['as', 'ad', 'ask', 'all', 'lad', 'sad', 'dad', 'fad', 'fall', 'flask', 'salad', 'add;', 'ask;'],
  },

  // UNIT 2: CENTER & FIRST VOWELS
  {
    id: 'u2-g',
    order: 5,
    unit: 2,
    unitTitle: 'Unit 2: Center Reach & Vowels (g h e i)',
    title: 'Letter G (Left Index Stretch)',
    newKeys: ['g'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'j', 'k', 'l', ';'],
    fingerTip: 'Reach right from F to G with your Left Index finger, then snap back to F.',
    targetWpm: 25,
    isolationSeeds: ['fgf gfg', 'gag gsg', 'gdf jkl', 'gfgf'],
    customWords: ['gag', 'sag', 'lag', 'jag', 'glad', 'flag', 'glass', 'gals', 'fags', 'slags'],
  },
  {
    id: 'u2-h',
    order: 6,
    unit: 2,
    unitTitle: 'Unit 2: Center Reach & Vowels (g h e i)',
    title: 'Letter H (Right Index Stretch)',
    newKeys: ['h'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'],
    fingerTip: 'Reach left from J to H with your Right Index finger, then return to J.',
    targetWpm: 26,
    isolationSeeds: ['jhj hjh', 'gh hg', 'hah hsh', 'fgh jkl;'],
    customWords: ['had', 'has', 'ash', 'lash', 'hash', 'half', 'hall', 'dash', 'flash', 'shall', 'glad'],
  },
  {
    id: 'u2-e',
    order: 7,
    unit: 2,
    unitTitle: 'Unit 2: Center Reach & Vowels (g h e i)',
    title: 'Letter E (Left Middle Up)',
    newKeys: ['e'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e'],
    fingerTip: 'Lift your Left Middle finger straight up from D to E without shifting your wrist.',
    targetWpm: 27,
    isolationSeeds: ['ded ede', 'efe eae', 'des lej', 'fee jee'],
    customWords: ['feel', 'seed', 'feed', 'heed', 'leaf', 'shelf', 'lake', 'jade', 'safe', 'sale', 'head', 'lead', 'else'],
  },
  {
    id: 'u2-i',
    order: 8,
    unit: 2,
    unitTitle: 'Unit 2: Center Reach & Vowels (g h e i)',
    title: 'Letter I (Right Middle Up)',
    newKeys: ['i'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i'],
    fingerTip: 'Lift your Right Middle finger straight up from K to I.',
    targetWpm: 28,
    isolationSeeds: ['kik iki', 'jij lil', 'die kie', 'fi ji'],
    customWords: ['like', 'side', 'hide', 'hill', 'skill', 'silk', 'kid', 'lid', 'said', 'sail', 'fail', 'shield', 'field'],
  },

  // UNIT 3: TOP ROW
  {
    id: 'u3-r',
    order: 9,
    unit: 3,
    unitTitle: 'Unit 3: Top Row (r u t y w o q p)',
    title: 'Letter R (Left Index Up)',
    newKeys: ['r'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r'],
    fingerTip: 'Move your Left Index up from F to R. Keep your Left Pinky near A.',
    targetWpm: 29,
    isolationSeeds: ['frf rfr', 'der ker', 'are ire', 'rfr'],
    customWords: ['read', 'fire', 'ride', 'rider', 'rail', 'dark', 'jar', 'far', 'ear', 'fear', 'dear', 'gear', 'real', 'free'],
  },
  {
    id: 'u3-u',
    order: 10,
    unit: 3,
    unitTitle: 'Unit 3: Top Row (r u t y w o q p)',
    title: 'Letter U (Right Index Up)',
    newKeys: ['u'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u'],
    fingerTip: 'Move your Right Index up from J to U, returning smoothly to J.',
    targetWpm: 30,
    isolationSeeds: ['juj uju', 'ful jul', 'rur uru', 'fuj'],
    customWords: ['full', 'dusk', 'rush', 'fluid', 'surge', 'guild', 'fuse', 'rule', 'fuel', 'sure', 'lure', 'use', 'user'],
  },
  {
    id: 'u3-t',
    order: 11,
    unit: 3,
    unitTitle: 'Unit 3: Top Row (r u t y w o q p)',
    title: 'Letter T (Left Index Diagonal)',
    newKeys: ['t'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't'],
    fingerTip: 'Stretch your Left Index up and right from F to T.',
    targetWpm: 31,
    isolationSeeds: ['ftf tft', 'rt tr', 'the sit', 'ftg'],
    customWords: ['fast', 'start', 'light', 'target', 'strike', 'test', 'rest', 'first', 'still', 'star', 'list', 'task', 'rate'],
  },
  {
    id: 'u3-y',
    order: 12,
    unit: 3,
    unitTitle: 'Unit 3: Top Row (r u t y w o q p)',
    title: 'Letter Y (Right Index Diagonal)',
    newKeys: ['y'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y'],
    fingerTip: 'Stretch your Right Index up and left from J to Y.',
    targetWpm: 32,
    isolationSeeds: ['jyj yjy', 'ty yt', 'hy ly', 'yjy'],
    customWords: ['day', 'sky', 'stay', 'rally', 'style', 'key', 'yes', 'yet', 'eye', 'easy', 'lady', 'july', 'yard', 'year'],
  },
  {
    id: 'u3-w',
    order: 13,
    unit: 3,
    unitTitle: 'Unit 3: Top Row (r u t y w o q p)',
    title: 'Letter W (Left Ring Up)',
    newKeys: ['w'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y', 'w'],
    fingerTip: 'Lift your Left Ring finger up from S to W.',
    targetWpm: 33,
    isolationSeeds: ['sws wsw', 'aw wa', 'we wi', 'swd'],
    customWords: ['wait', 'wake', 'week', 'wild', 'wish', 'wise', 'west', 'ware', 'wear', 'away', 'wide', 'will', 'well', 'wall'],
  },
  {
    id: 'u3-o',
    order: 14,
    unit: 3,
    unitTitle: 'Unit 3: Top Row (r u t y w o q p)',
    title: 'Letter O (Right Ring Up)',
    newKeys: ['o'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y', 'w', 'o'],
    fingerTip: 'Lift your Right Ring finger up from L to O.',
    targetWpm: 34,
    isolationSeeds: ['lol olo', 'ko ok', 'so lo', 'or do'],
    customWords: ['word', 'walk', 'world', 'look', 'gold', 'flow', 'solid', 'orbit', 'shadow', 'hold', 'fold', 'good', 'work', 'door'],
  },
  {
    id: 'u3-q',
    order: 15,
    unit: 3,
    unitTitle: 'Unit 3: Top Row (r u t y w o q p)',
    title: 'Letter Q (Left Pinky Up)',
    newKeys: ['q'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y', 'w', 'o', 'q'],
    fingerTip: 'Reach your Left Pinky straight up from A to Q. Pair Q smoothly with U!',
    targetWpm: 34,
    isolationSeeds: ['aqa qaq', 'qu uq', 'qwa sqa', 'qui quo'],
    customWords: ['quit', 'quill', 'quest', 'equal', 'squad', 'liquid', 'quiet', 'quite', 'quote', 'aqua'],
  },
  {
    id: 'u3-p',
    order: 16,
    unit: 3,
    unitTitle: 'Unit 3: Top Row (r u t y w o q p)',
    title: 'Letter P (Right Pinky Up)',
    newKeys: ['p'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y', 'w', 'o', 'q', 'p'],
    fingerTip: 'Reach your Right Pinky up from ; to P.',
    targetWpm: 35,
    isolationSeeds: [';p; p;p', 'lp pl', 'op po', 'ap pa'],
    customWords: ['play', 'spark', 'power', 'pilot', 'pulse', 'script', 'deep', 'keep', 'step', 'stop', 'ship', 'hope', 'speed', 'paper'],
  },

  // UNIT 4: BOTTOM ROW
  {
    id: 'u4-c',
    order: 17,
    unit: 4,
    unitTitle: 'Unit 4: Bottom Row (c m v n x z b , . /)',
    title: 'Letter C (Left Middle Down)',
    newKeys: ['c'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y', 'w', 'o', 'q', 'p', 'c'],
    fingerTip: 'Drop your Left Middle finger down-right from D to C.',
    targetWpm: 36,
    isolationSeeds: ['dcd cdc', 'ec ce', 'sc cs', 'cfc'],
    customWords: ['code', 'craft', 'scale', 'clear', 'focus', 'core', 'card', 'care', 'case', 'class', 'close', 'cloud', 'clock', 'track'],
  },
  {
    id: 'u4-m',
    order: 18,
    unit: 4,
    unitTitle: 'Unit 4: Bottom Row (c m v n x z b , . /)',
    title: 'Letter M (Right Index Down)',
    newKeys: ['m'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y', 'w', 'o', 'q', 'p', 'c', 'm'],
    fingerTip: 'Drop your Right Index finger down-right from J to M.',
    targetWpm: 37,
    isolationSeeds: ['jmj mjm', 'km mk', 'um mu', 'am ma'],
    customWords: ['master', 'storm', 'frame', 'aim', 'music', 'make', 'mode', 'most', 'more', 'team', 'time', 'form', 'home', 'smart'],
  },
  {
    id: 'u4-v',
    order: 19,
    unit: 4,
    unitTitle: 'Unit 4: Bottom Row (c m v n x z b , . /)',
    title: 'Letter V (Left Index Down)',
    newKeys: ['v'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y', 'w', 'o', 'q', 'p', 'c', 'm', 'v'],
    fingerTip: 'Drop your Left Index finger down-right from F to V.',
    targetWpm: 38,
    isolationSeeds: ['fvf vfv', 'ev ve', 'av va', 'rv vr'],
    customWords: ['save', 'wave', 'drive', 'voice', 'victory', 'view', 'very', 'vast', 'move', 'live', 'give', 'five', 'have', 'love', 'over', 'silver'],
  },
  {
    id: 'u4-n',
    order: 20,
    unit: 4,
    unitTitle: 'Unit 4: Bottom Row (c m v n x z b , . /)',
    title: 'Letter N (Right Index Down)',
    newKeys: ['n'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y', 'w', 'o', 'q', 'p', 'c', 'm', 'v', 'n'],
    fingerTip: 'Reach your Right Index down-left from J to N.',
    targetWpm: 39,
    isolationSeeds: ['jnj njn', 'mn nm', 'in ni', 'an na'],
    customWords: ['land', 'mind', 'learn', 'crown', 'horizon', 'need', 'near', 'name', 'note', 'line', 'fine', 'train', 'sound', 'round', 'point'],
  },
  {
    id: 'u4-x',
    order: 21,
    unit: 4,
    unitTitle: 'Unit 4: Bottom Row (c m v n x z b , . /)',
    title: 'Letter X (Left Ring Down)',
    newKeys: ['x'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y', 'w', 'o', 'q', 'p', 'c', 'm', 'v', 'n', 'x'],
    fingerTip: 'Drop your Left Ring finger down-right from S to X.',
    targetWpm: 40,
    isolationSeeds: ['sxs xsx', 'ex xe', 'ax xa', 'ix xi'],
    customWords: ['next', 'axis', 'pixel', 'index', 'matrix', 'text', 'extra', 'exact', 'exit', 'fix', 'mix', 'six', 'fox', 'wax', 'relax', 'reflex'],
  },
  {
    id: 'u4-z',
    order: 22,
    unit: 4,
    unitTitle: 'Unit 4: Bottom Row (c m v n x z b , . /)',
    title: 'Letter Z (Left Pinky Down)',
    newKeys: ['z'],
    unlockedKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', 'e', 'i', 'r', 'u', 't', 'y', 'w', 'o', 'q', 'p', 'c', 'm', 'v', 'n', 'x', 'z'],
    fingerTip: 'Drop your Left Pinky down-right from A to Z.',
    targetWpm: 40,
    isolationSeeds: ['aza zaz', 'az za', 'oz zo', 'ez ze'],
    customWords: ['zero', 'zone', 'zenith', 'puzzle', 'zoom', 'size', 'maze', 'gaze', 'haze', 'fizz', 'jazz', 'quiz', 'prize', 'freeze'],
  },
  {
    id: 'u4-b',
    order: 23,
    unit: 4,
    unitTitle: 'Unit 4: Bottom Row (c m v n x z b , . /)',
    title: 'Letter B (Left Index Long Reach)',
    newKeys: ['b'],
    unlockedKeys: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z', ';'],
    fingerTip: 'Stretch your Left Index down and across to B—you now control all 26 letters!',
    targetWpm: 42,
    isolationSeeds: ['fbf bfb', 'gb bg', 'vb bv', 'ab ba'],
    customWords: ['bold', 'build', 'blade', 'amber', 'bridge', 'blaze', 'box', 'base', 'best', 'back', 'book', 'bank', 'table', 'orbit', 'robot'],
  },
  {
    id: 'u4-punct',
    order: 24,
    unit: 4,
    unitTitle: 'Unit 4: Bottom Row (c m v n x z b , . /)',
    title: 'Bottom Punctuation: , . /',
    newKeys: [',', '.', '/'],
    unlockedKeys: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z', ';', ',', '.', '/'],
    fingerTip: 'Right Middle drops to comma (,), Right Ring to period (.), Right Pinky to slash (/).',
    targetWpm: 42,
    isolationSeeds: ['k,k l.l ;/;', 'a, b. c/', 'and, or. at/'],
    customWords: ['fast,', 'calm.', 'yes,', 'done.', 'src/app', 'a/b', 'code,', 'type.', 'flow,', 'focus.'],
  },

  // UNIT 5: CAPITALS, NUMBERS & GRADUATION
  {
    id: 'u5-caps',
    order: 25,
    unit: 5,
    unitTitle: 'Unit 5: Capitals, Numbers & Fluency',
    title: 'Shift Key Capitals (A–Z)',
    newKeys: ['Shift'],
    unlockedKeys: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z', ';', ',', '.', '/'],
    fingerTip: 'Use the opposite hand Pinky for Shift: Right Shift for left-hand capitals, Left Shift for right-hand capitals.',
    targetWpm: 44,
    isolationSeeds: ['Aa Ss Dd Ff', 'Jj Kk Ll ;;', 'Arise Typer'],
    customWords: ['Arise', 'Typer', 'Quick', 'Bright', 'Falcon', 'Orbit', 'Matrix', 'Zenith', 'Signal', 'Horizon', 'Spark.', 'Focus,'],
  },
  {
    id: 'u5-num-left',
    order: 26,
    unit: 5,
    unitTitle: 'Unit 5: Capitals, Numbers & Fluency',
    title: 'Left Number Row: 1 2 3 4 5',
    newKeys: ['1', '2', '3', '4', '5'],
    unlockedKeys: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z', ';', ',', '.', '/', '1', '2', '3', '4', '5'],
    fingerTip: 'Reach straight above the top row: Pinky (1), Ring (2), Middle (3), Index (4 & 5).',
    targetWpm: 38,
    isolationSeeds: ['a1 s2 d3 f4 f5', '123 45 54321', '14 25 34 51'],
    customWords: ['12', '34', '45', '152', '341', '523', 'step1', 'level2', 'zone3', 'code4', 'wave5'],
  },
  {
    id: 'u5-num-right',
    order: 27,
    unit: 5,
    unitTitle: 'Unit 5: Capitals, Numbers & Fluency',
    title: 'Right Number Row: 6 7 8 9 0',
    newKeys: ['6', '7', '8', '9', '0'],
    unlockedKeys: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z', ';', ',', '.', '/', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    fingerTip: 'Right Index reaches 6 & 7, Middle reaches 8, Ring reaches 9, Pinky reaches 0.',
    targetWpm: 38,
    isolationSeeds: ['j6 j7 k8 l9 ;0', '67890 09876', '2026 1980 475'],
    customWords: ['67', '89', '90', '608', '790', '2026', 'score90', 'wpm85', 'level10', 'sector7', '100%'],
  },
  {
    id: 'u5-master',
    order: 28,
    unit: 5,
    unitTitle: 'Unit 5: Capitals, Numbers & Fluency',
    title: 'Grand Fluency Graduation',
    newKeys: ['A–Z', '0–9'],
    unlockedKeys: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z', ';', ',', '.', '/', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    fingerTip: 'Keep your eyes strictly on the screen—trust your finger map across every row.',
    targetWpm: 48,
    isolationSeeds: ['The quick brown fox jumps over the lazy dog.'],
    customWords: [],
  },
];

const MASTER_GRADUATION_LINES = [
  'The quick brown fox jumps over 12 lazy dogs while 45 nimble pilots track every key.',
  'Sharp focus, steady posture, and rhythmic cadence turn 30 WPM into 75 WPM.',
  'Type cleanly across Home, Top, and Bottom rows; never glance down at 89 keys.',
];

export interface LessonDrillStages {
  stage1Length: number; // Isolation warmup end index
  stage2Length: number; // Real words end index
  text: string;
}

export function generateLessonDrill(lesson: CourseLesson): LessonDrillStages {
  if (lesson.id === 'u5-master') {
    const text = MASTER_GRADUATION_LINES.join(' ');
    return {
      stage1Length: Math.floor(text.length * 0.33),
      stage2Length: Math.floor(text.length * 0.67),
      text,
    };
  }

  const allowedSet = new Set(lesson.unlockedKeys.map((k) => k.toLowerCase()));
  const targetLower = lesson.newKeys.map((k) => k.toLowerCase());

  // Stage 1: Isolation warmup
  const stage1Parts: string[] = [];
  for (let i = 0; i < 6; i++) {
    stage1Parts.push(lesson.isolationSeeds[i % lesson.isolationSeeds.length]);
  }
  const stage1 = stage1Parts.join(' ');

  // Stage 2: Valid real words strictly from unlocked keys, prioritizing new keys
  const matchingBank = VOCAB_BANK.filter((w) => {
    for (const ch of w) {
      if (!allowedSet.has(ch)) return false;
    }
    return targetLower.some((nk) => w.includes(nk));
  });

  const combinedPool = Array.from(new Set([...lesson.customWords, ...matchingBank]));
  const wordSource = combinedPool.length > 0 ? combinedPool : lesson.isolationSeeds;
  const stage2Words: string[] = [];
  for (let i = 0; i < 14; i++) {
    stage2Words.push(wordSource[(i * 3 + Math.floor(Math.random() * wordSource.length)) % wordSource.length]);
  }
  const stage2 = stage2Words.join(' ');

  // Stage 3: Cadence flow mixing custom words + full unlocked pool
  const generalUnlocked = VOCAB_BANK.filter((w) => [...w].every((ch) => allowedSet.has(ch)));
  const flowPool = combinedPool.length >= 4 ? [...combinedPool, ...generalUnlocked.slice(0, 8)] : wordSource;
  const stage3Words: string[] = [];
  for (let i = 0; i < 12; i++) {
    stage3Words.push(flowPool[Math.floor(Math.random() * flowPool.length)]);
  }
  const stage3 = stage3Words.join(' ');

  const text = `${stage1} ${stage2} ${stage3}`.replace(/\s+/g, ' ').trim();
  return {
    stage1Length: stage1.length,
    stage2Length: stage1.length + 1 + stage2.length,
    text,
  };
}
