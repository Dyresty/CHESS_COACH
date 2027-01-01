import { View } from 'react-native'
import { CLASS_INFO, MOVE_CLASSES } from '../../../core/review'
import { ClassBadge, Heading, Row, T, Title } from '../ui/kit'
import { Screen, TopBar } from '../ui/Screen'
import { space } from '../ui/theme'

const SECTIONS: [string, string[]][] = [
  ['The idea', ['At your level, games are lost by leaving pieces where they can be taken and by not seeing threats. This app finds those moments in your own games and makes you practise them until you stop.']],
  [
    'The routine',
    ['1. Do today’s training. It takes about six minutes.', '2. Play on chess.com. Use Warm up in the Play tab first if you have two minutes.', '3. Open the app again. It picks up your new games by itself and adds the mistakes to your training.'],
  ],
  ['How your moves are checked', ['Stockfish, a chess engine, runs on your phone. It compares your chances of winning before and after every move. A big drop is a blunder, a smaller one is a mistake. No AI service is used, and only downloading games needs internet.']],
  ['Why positions come back', ['If you solve one, it returns in a few days, then in weeks. If you miss it, it returns soon. Once it isn’t due for a week it counts as fixed.']],
  [
    'The bot',
    [
      'You keep your side and the bot plays the other one. Gentle leaves its pieces loose but always takes yours when it can. Easy makes some real mistakes. Medium rarely slips. Hard plays the engine’s best move.',
      'Blunder guard checks your move before it counts and warns you if it loses something. Turn it off when you want a real test.',
    ],
  ],
]

export default function Help() {
  return (
    <Screen top={<TopBar />}>
      <Title>How the app works</Title>
      {SECTIONS.map(([title, body]) => (
        <View key={title} style={{ gap: space.s }}>
          <Heading>{title}</Heading>
          {body.map((b) => (
            <T key={b}>{b}</T>
          ))}
        </View>
      ))}
      <View style={{ gap: space.m }}>
        <Heading>What the move labels mean</Heading>
        {MOVE_CLASSES.map((cls) => (
          <Row key={cls} style={{ gap: space.m, alignItems: 'flex-start' }}>
            <ClassBadge cls={cls} size={28} />
            <View style={{ flex: 1 }}>
              <T weight="bold">{CLASS_INFO[cls].label}</T>
              <T size={15} tone="soft">
                {CLASS_INFO[cls].meaning}
              </T>
            </View>
          </Row>
        ))}
        <T size={14} tone="soft">
          The labels come from the engine on your phone, so a few differ from chess.com’s.
        </T>
      </View>
    </Screen>
  )
}
