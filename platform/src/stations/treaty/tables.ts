import { THINGS, type Thing } from './elders'

/** What two camps can be at odds about, from the gentlest to the hardest within each set of rules. */
export type Kind = 'swap' | 'rivals' | 'narrow' | 'one' | 'both' | 'clash'

/**
 * Two rows of stakes that make a good quarrel. They speak of four parts; a ford decides which thing plays
 * which. Under the second set of rules the first part is wanted beside the second.
 */
export interface Table {
  stake: readonly [readonly number[], readonly number[]]
  /** Parts the two elders may have a hand on at the start, so that three cups a side can single out the best arrangement. */
  holds: readonly (readonly [Thing, Thing])[]
}

/**
 * Every table that may be dealt, once: the same one with other things in its parts, or with the camps
 * changed, is not listed again. Four digits of base 16 for the stakes of either camp, four for the pairs
 * of parts to start from. tests/treaty.test.ts holds the conditions and finds this list again from nothing.
 */
const LIST: Record<Kind, string> = {
  swap: `
    a7216743ff00 a7213764fffd a5417283bbb0 96417283ffff 96416374aaaa 96326374bbba 87417283ffff 87416374aaaa 87326374bbba 87325861dddd 86516473bbbb 86516374aaa0
    86426374aaaa`,
  rivals: `
    a7218435eee0 a7217436eff0 a6318435fffe a6318174ffee a6318165ffff a5419623fffc a5419173fffa a5419164fffe a5418723fffc a5418624fffe a5418534fffe a5418273fffa
    a5418264fffe a5418174fffe a5418165fffe a5417634ceec a5417265fffe a5329173fffa a5329164fffe a5328624aaa0 a5328273fffa a5328264fffe a5328174fffe a5328165fffe
    a5328156fffe a5327634eeec a5327265fffe a5327256fffe 97319425ffee 97319416ffee 97318534fffe 97318435eee0 96419425fffe 96418174fffe 96417265ffff 96329425ffee
    96328435fffe 95428273fffa 95428264fffe 95427364ffff 86427364ffff`,
  narrow: `
    a721a352fff0 a7219452ff00 a7218462ff00 a7218453ffe0 a7217643ffec a7217463fef0 a6319452ff00 a5419371eeee a5419362aaa0 a5329371eeee a5327643fff0 97319452ff00
    97318561fef0 97318462ff00 97318453ffe0 97317562fef0 96327463aaaa`,
  one: `
    79316842ff00 79316743dd00 79315942ff00 79315843ff0d 79314853dd0d 79312a53dd0d 73916194fbff 73915294fbff 71936194fbff 71934196ffff 71933197ffff 6a316a31cc00
    6a314835ffdf 6a312a35dddd 6a312945ff0f 6a311a45dddd 69416842ff00 69416743dd0c 69415843ff0d 69413854dd0d 69411a54ff0f 69326932f50f 69323845ffdf 64915294fbff
    64911496ffff 63a16194fbff 63a15294fbff 63a14295ffff 63926194fbff 63925294fbff 63924295ffff 63922396ffff 63921397ffff 62936194fbff 62935294fbff 62934295ffff
    62934196ffff 62933296ffff 61a36194fbff 61a34196ffff 61a33197ffff 61946194bbbb 5a413845dd0d 5a411a45dd0d 56816491bbbb 56814691bbbb 54a172a1f0ff 54a163a1f0ff
    54a154a1ffff 54a153a2ffff 54a152a3ffff 54a114a5ffff 53a251a4ffff 53a232a5ffff 53a223a5ffff 52a351a4ffff 52a341a5ffff 52a332a5ffff 52a323a5ffff 52a313a6fbff
    51a451a4ffff 51a441a5ffff 51a431a6fbff 51a412a7fbff 4a513a52ff0f 49613854fddf 49611a54ffdf 49611856ffff 46914691bbbb 46824691bbbb 46823791bbbb 46734691bbbb
    46733791b99b 45a163a1ffff 45a154a1b0bb 45a145a1b0bb 45926491bbbb 43765267f0ff 43764367f0ff 419641a5fbff 419621a7b0bb 3a611964fddf 369227a1bbff 36743791fbff
    36743584b0bb 36742684b0bb 36741784b0bb 35a235a2b0bb 34763476fbfb 329631a6f3ff 31a631a6f3ff 319741a5bbff 268427a1fbff`,
  both: `
    a5412675fff0 a5324718fff5 a4512765fff0 a3524178fff3 a2534871fff9 a1542567fff0 95427a12ddc0 95424718ffff 945271a2bab0 94524178ffff 925472a1bab0 92544871ffff
    86518354fffe 86512675ffff 85618534fffe 85612765ffff 85434718ffff 854339175550 85433728ffff 84538156fffe 84534178ffff 84533278ffff 845331973330 83544871ffff
    83543872ffff 835437919990 81652567ffff 7a217625ee00 76436a13ccc0 76434718fff5 764339175500 76432a175500 756271a2aaa0 746361a3aaa0 74634178fff3 746331973030
    746321a73030 736463a1aaa0 73644871fff9 736437919090 736427a19090 72a17265e0e0 57622675ffff 56812756ffff 56722765ffff 52762567ffff 51862657ffff 48712675ffff
    48712576ffff 48711685ffff 47812765ffff 47812756ffff 47811865ffff 41872657ffff 41872567ffff 41871568ffff 39713476ffff 38722675ffff 37822765ffff 32872567ffff
    31972657ffff`,
  clash: `
    7a216851dd00 7a216725ff09 7a215861ff00 7a215834ff0f 7a215726ff00 7a214871ffff 7a214826ff00 7a213926ff00 7a212a71ff00 7a211a27ff05 7a211937ff05 793139719909
    79313845ffdd 739137919099 73913485fbfb 72a16581b0b0 72a16275f0f9 72a15681f0f0 72a15384f0ff 72a15276f0f0 72a14781ffff 72a14286f0f0 72a13296f0f0 72a127a1f0f0
    72a11397f0f3 72a112a7f0f3 71a26572f0f3 71a26185b0b0 71a25672f0f0 71a25483f0ff 71a25186f0f0 71a24682f0f0 71a24187ffff 71a23692f0f0 71a221a7f0f0 71a217a2f0f9
    71a21793f0f9 71933584fbfb 719331973033 6a315861ffff 6a3148719909 6a313854dd00 6a313845ffdd 6a312a71ffff 69325726ffff 69324826ffff 69321937ffff 67432a175500
    647321a73030 63a15681ffff 63a147819099 63a13584b0b0 63a13485fbfb 63a127a1ffff 63925276ffff 63924286ffff 63921397ffff 637427a19090 62935672ffff 62934682ffff
    62931793ffff 61a35186ffff 61a341873033 61a33584fbfb 61a33485b0b0 61a321a7ffff 5a413845dd0d 5a325726ff00 5a324826ff00 5a321a27ff05 5a321937ff05 58612756ffff
    58433827dd0d 58432a175505 56812576ffff 567252a3aaaa 54a13485b0bb 54833287b0bb 53a25276f0f0 53a24286f0f0 53a21397f0f3 53843782b0bb 538427a19099 52a34682f0f0
    52a317a2f0f9 52a31793f0f9 51a43584b0bb 51862675ffff 49611a455005 48622756ffff 46822576ffff 42862675ffff 419615a40099 3a611a45d00d 36a114a5b00b 36922576ffff
    32962675ffff 31a615a400bb 21a715a400bb`,
}

function parse(token: string): Table {
  const [a, b, c, d, e, f, g, h] = [...token].map((x) => Number.parseInt(x, 16)) as [number, number, number, number, number, number, number, number]
  const holds = Number.parseInt(token.slice(8), 16)
  return { stake: [[a, b, c, d], [e, f, g, h]], holds: THINGS.flatMap((x) => THINGS.flatMap((y) => ((holds >> (4 * x + y)) & 1 ? [[x, y] as const] : []))) }
}

const read = (kind: Kind): readonly Table[] => LIST[kind].trim().split(/\s+/).map(parse)

export const TABLES: Record<Kind, readonly Table[]> = { swap: read('swap'), rivals: read('rivals'), narrow: read('narrow'), one: read('one'), both: read('both'), clash: read('clash') }
