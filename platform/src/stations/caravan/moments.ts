import type { Text } from '@/i18n/text'
import type { Change } from './rounds'

/** The small scenes a visit can leave behind, for somebody who has never seen the valley. */

export const NEXT = {
  music: {
    en: 'Musicians march through the valley, and whoever they reach dances off behind them. A large group is waiting on their way. Another house is nearer to you, and somebody there is already holding out a reed. You go to the large group, and they have drunk before the music arrives.',
    fr: 'Une fanfare traverse la vallée, et tous ceux qu’elle rejoint partent en dansant derrière elle. Un grand groupe attend sur son passage. Une autre maison est plus près de vous, et quelqu’un y tend déjà son roseau. Vous allez vers le grand groupe, qui a bu avant que la musique arrive.',
  },
  reeds: {
    en: 'A goat has eaten the long reeds with which the people of a house drink. You go by the reed bed first. When you set the jar down in front of them, a fresh bundle stands in it, and they all drink at once.',
    fr: 'Une chèvre a mangé les longs roseaux avec lesquels boivent les gens d’une maison. Vous passez d’abord par la roselière. Quand vous posez la jarre devant eux, une botte toute fraîche y est plantée, et ils boivent tous en même temps.',
  },
  farther: {
    en: 'In front of the nearest house somebody is waiting for water with a long reed. You look over, and lead the beast with the jars to another house farther on, where more people are waiting.',
    fr: 'Devant la maison la plus proche, on attend de l’eau, un long roseau à la main. Vous regardez de ce côté, puis vous menez la bête et ses jarres jusqu’à une maison plus éloignée, où attendent plus de gens.',
  },
  smaller: {
    en: 'From where you stand you can see the largest group that is waiting for water. You go to a smaller one first. From there it is only a short way to the next people.',
    fr: 'De là où vous êtes, vous voyez le groupe le plus nombreux qui attend de l’eau. Vous allez d’abord vers un plus petit. De là, il n’y a qu’un bout de chemin jusqu’aux suivants.',
  },
} satisfies Record<string, Text>

export const NEXT_MISSED = {
  dusk: {
    en: 'You lead the beast on towards another house. It drinks a jar itself at every heap of stones. Before you get there too few jars are left for anybody, and night falls.',
    fr: 'Vous menez la bête vers une autre maison. À chaque tas de pierres, elle boit elle-même une jarre. Avant d’y arriver, il n’en reste plus assez pour personne, et la nuit tombe.',
  },
  chewed: {
    en: 'You come to a house with a full jar, and the people hold up what a goat has left of their reeds. They have nothing to drink with. You set out again to fetch new ones.',
    fr: 'Vous arrivez devant une maison avec une jarre pleine, et on vous montre ce qu’une chèvre a laissé des roseaux. Il n’y a plus rien pour boire. Vous repartez en chercher d’autres.',
  },
  music: {
    en: 'You stop at a small group first, and they drink. Musicians are marching towards a larger one, to take it along to a wedding, and from here you can no longer be there before the music.',
    fr: 'Vous vous arrêtez d’abord auprès d’un petit groupe, qui boit. Une fanfare marche vers un groupe plus grand pour l’emmener à un mariage, et d’ici vous ne pouvez plus y être avant la musique.',
  },
  nearest: {
    en: 'You stop at the nearest house, and they drink. When you look round afterwards, a larger group can no longer be reached before the evening.',
    fr: 'Vous vous arrêtez à la maison la plus proche, et on y boit. Quand vous regardez autour de vous ensuite, un groupe plus grand ne peut plus être atteint avant le soir.',
  },
  farthest: {
    en: 'You go to the largest group, a long way off, and they all drink. After that hardly a jar is left on the beast, and the houses round about wait for the next day.',
    fr: 'Vous allez vers le groupe le plus nombreux, au bout d’un long chemin, et tout le monde boit. Après cela, la bête ne porte presque plus de jarres, et les maisons d’alentour attendent le lendemain.',
  },
} satisfies Record<string, Text>

const COMES: Record<Change['kind'], Text> = {
  house: {
    en: 'A round house gets up on four feet, trots across the valley and sits down in the middle of a channel. The beast with the jars does not fit past it any more.',
    fr: 'Une maison ronde se lève sur quatre pieds, traverse la vallée au trot et s’assoit au milieu d’un canal. La bête et ses jarres ne passent plus.',
  },
  door: {
    en: 'A door that was shut all morning opens, and people come out with their reeds and wait for water as well.',
    fr: 'Une porte restée fermée toute la matinée s’ouvre, des gens sortent avec leurs roseaux et attendent de l’eau à leur tour.',
  },
  cloud: {
    en: 'The only cloud of this country stops above a house and rains on it, and the people there drink out of their hats.',
    fr: 'L’unique nuage du pays s’arrête au-dessus d’une maison et y laisse tomber sa pluie, et les gens boivent dans leurs chapeaux.',
  },
}
const after = (kind: Change['kind'], { en, fr }: Text): Text => ({ en: `${COMES[kind].en} ${en}`, fr: `${COMES[kind].fr} ${fr}` })

export const TURN = {
  house: after('house', { en: 'You look where the way is still free, and lead it to other people.', fr: 'Vous regardez où la voie est encore libre, et vous la menez vers d’autres gens.' }),
  door: after('door', { en: 'You go to them next.', fr: 'C’est vers eux que vous allez ensuite.' }),
  cloud: after('cloud', { en: 'You leave that house out, and the next jar goes to others.', fr: 'Vous laissez cette maison de côté, et la jarre suivante va à d’autres.' }),
} satisfies Record<Change['kind'], Text>

export const TURN_MISSED = {
  house: after('house', { en: 'You lead it the long way round, and at every heap of stones it drinks another jar.', fr: 'Vous lui faites faire le grand tour, et à chaque tas de pierres elle boit une jarre de plus.' }),
  door: after('door', { en: 'You look over to them, and go to another house.', fr: 'Vous regardez de leur côté, et vous allez vers une autre maison.' }),
  cloud: after('cloud', { en: 'You go on to another house, and after that nobody else can be reached before the evening.', fr: 'Vous continuez vers une autre maison, et après cela plus personne ne peut être atteint avant le soir.' }),
} satisfies Record<Change['kind'], Text>

/** Those who call: with the musicians on their way to them, or without reeds. */
export const CALL = {
  music: {
    served: {
      en: 'In front of a house they stamp and clap, because musicians will soon come by and take them along. You bring them a jar, and they are asleep before the music is there.',
      fr: 'Devant une maison, on tape des pieds et des mains, parce qu’une fanfare va bientôt passer et tout emmener. Vous y portez une jarre, et tout le monde dort avant l’arrivée de la musique.',
    },
    left: {
      en: 'In front of a house they stamp and clap from early morning on. You look over, and lead the beast to people who stand there without a sound.',
      fr: 'Devant une maison, on tape des pieds et des mains depuis le petit matin. Vous regardez de ce côté, puis vous menez la bête vers des gens qui attendent sans un bruit.',
    },
    servedAnyway: {
      en: 'In front of a house they stamp and clap. You bring them a jar, and they drink. In the evening a larger group, which had made no noise, sets off with lanterns to drink at the lake.',
      fr: 'Devant une maison, on tape des pieds et des mains. Vous y portez une jarre, et l’on boit. Le soir, un groupe plus nombreux, qui n’avait pas fait de bruit, part avec des lanternes boire au lac.',
    },
    missed: {
      en: 'In front of a house they stamp and clap. You are somewhere else when the musicians get there, and they all get up and dance off behind the music.',
      fr: 'Devant une maison, on tape des pieds et des mains. Vous êtes ailleurs quand la fanfare y arrive, et tout le monde se lève et part en dansant derrière elle.',
    },
  },
  reeds: {
    served: {
      en: 'A goat has eaten the reeds of a house, and the people run after it round their stone and shout. You fetch a new bundle at the reed bed and bring it to them with a jar.',
      fr: 'Une chèvre a mangé les roseaux d’une maison, et les gens lui courent après en criant autour de leur pierre. Vous prenez une botte à la roselière et vous la leur apportez avec une jarre.',
    },
    left: {
      en: 'A goat has eaten the reeds of a house, and the people run after it round their stone and shout. You look over, and lead the beast to others who stand there without a sound.',
      fr: 'Une chèvre a mangé les roseaux d’une maison, et les gens lui courent après en criant autour de leur pierre. Vous regardez de ce côté, puis vous menez la bête vers d’autres, qui attendent sans un bruit.',
    },
    servedAnyway: {
      en: 'A goat has eaten the reeds of a house, and the people run after it and shout. You fetch them a new bundle, and they drink. In the evening a larger group, which had made no noise, sets off with lanterns to drink at the lake.',
      fr: 'Une chèvre a mangé les roseaux d’une maison, et les gens lui courent après en criant. Vous leur apportez une botte neuve, et ils boivent. Le soir, un groupe plus nombreux, qui n’avait pas fait de bruit, part avec des lanternes boire au lac.',
    },
    missed: {
      en: 'A goat has eaten the reeds of a house, and the people hold up the chewed ends. You go to others. In the evening they light their lanterns and walk to the lake to drink.',
      fr: 'Une chèvre a mangé les roseaux d’une maison, et les gens montrent ce qu’il en reste. Vous allez vers d’autres. Le soir, ils allument leurs lanternes et vont boire au lac.',
    },
  },
} satisfies Record<string, Record<string, Text>>

export const JAR = {
  turned: {
    en: 'They have drunk and are asleep under their hats. You lift the empty jar out of its stone, put it back upside down, and only then walk on.',
    fr: 'Tout le monde a bu et dort sous son chapeau. Vous sortez la jarre vide de sa pierre, vous la remettez à l’envers, et seulement ensuite vous repartez.',
  },
  left: {
    en: 'They have drunk and are asleep under their hats. You walk on, and behind you the empty jar still stands the right way up.',
    fr: 'Tout le monde a bu et dort sous son chapeau. Vous repartez, et derrière vous la jarre vide est restée à l’endroit.',
  },
} satisfies Record<string, Text>

export const TRAIL = {
  strap: {
    hung: {
      en: 'A strap of the rack drags through the dust behind the beast, and nobody has said a word about it. You pick it up and hang it back where it belongs.',
      fr: 'Une sangle du bât traîne dans la poussière derrière la bête, et personne n’en a dit un mot. Vous la ramassez et vous la raccrochez à sa place.',
    },
    left: {
      en: 'A strap of the rack drags through the dust behind the beast, from one heap of stones to the next. In the evening it still does.',
      fr: 'Une sangle du bât traîne dans la poussière derrière la bête, d’un tas de pierres à l’autre. Le soir, elle traîne encore.',
    },
  },
  goat: {
    hung: {
      en: 'A small wooden goat on wheels rolls along on a string behind the beast. You pick it up and hang it on the rack.',
      fr: 'Une petite chèvre en bois roule au bout d’une ficelle derrière la bête. Vous la ramassez et vous l’accrochez au bât.',
    },
    left: {
      en: 'A small wooden goat on wheels rolls along on a string behind the beast, over every stone. You let it roll.',
      fr: 'Une petite chèvre en bois roule au bout d’une ficelle derrière la bête et saute sur chaque caillou. Vous la laissez rouler.',
    },
  },
} satisfies Record<string, Record<string, Text>>
