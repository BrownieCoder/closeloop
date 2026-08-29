const MILLISECONDS_PER_DAY = 86_400_000;
const ROTATION_STEP = 37;
const ROTATION_OFFSET = 17;

export type EncouragementLocale = 'en' | 'zh-CN';

export const DAILY_ENCOURAGEMENT_RECORDS = [
  {
    zh: '今天慢一点，也不影响这一天的完整。',
    en: 'Moving more slowly today does not make the day any less whole.',
  },
  {
    zh: '精力有限时，少做一点也很合理。',
    en: 'When energy is limited, doing a little less is entirely reasonable.',
  },
  {
    zh: '暂时放下，不等于放弃这件事。',
    en: 'Setting it aside for now is not the same as giving up.',
  },
  {
    zh: '眼前这一小步，本身就是进展。',
    en: 'This small step in front of you is progress in itself.',
  },
  {
    zh: '有些答案，今天不必急着找到。',
    en: 'Some answers do not need to be found today.',
  },
  { zh: '休息也可以是今天的一部分。', en: 'Rest can be part of today, too.' },
  {
    zh: '不确定的时候，保留空间也很合理。',
    en: 'When things feel uncertain, leaving some room is reasonable.',
  },
  {
    zh: '今天只做一件重要的事，也可以。',
    en: 'Doing just one important thing today can be enough.',
  },
  {
    zh: '没有进展的时刻，也不需要被责备。',
    en: 'A moment without progress does not call for blame.',
  },
  {
    zh: '现在的感受，不必立刻解释清楚。',
    en: 'What you feel right now does not need an immediate explanation.',
  },
  {
    zh: '给事情起个名字，本身就是一种整理。',
    en: 'Giving something a name is already a form of sorting.',
  },
  {
    zh: '有些决定，到够用的程度就能停下。',
    en: 'Some decisions can stop once they are good enough.',
  },
  {
    zh: '大问题也可以只看眼前的一小块。',
    en: 'A large problem can be viewed one small part at a time.',
  },
  {
    zh: '今天的速度，不需要和昨天一样。',
    en: 'Today’s pace does not need to match yesterday’s.',
  },
  {
    zh: '能量不多的一天，也可以平稳度过。',
    en: 'A low-energy day can still pass quietly and steadily.',
  },
  {
    zh: '没有力气解释时，沉默也是选择。',
    en: 'When explaining takes too much energy, silence is also an option.',
  },
  {
    zh: '留一点空白，也是在照顾注意力。',
    en: 'Leaving some empty space is one way to care for attention.',
  },
  {
    zh: '身体需要休息时，暂停很合理。',
    en: 'When the body needs rest, pausing is reasonable.',
  },
  {
    zh: '一件事没做完，不等于今天被浪费。',
    en: 'One unfinished thing does not mean the day was wasted.',
  },
  {
    zh: '现在不处理，也可以设个日期再看。',
    en: 'What is not handled now can have a date for later.',
  },
  {
    zh: '有些念头写下来，就不必一直握着。',
    en: 'Some thoughts can be written down instead of held all day.',
  },
  {
    zh: '很小的进展，也有实际的分量。',
    en: 'Even very small progress carries real weight.',
  },
  {
    zh: '今天没有答案，也不代表判断失效。',
    en: 'Having no answer today does not invalidate your judgment.',
  },
  {
    zh: '够用的决定，常常比完美更轻松。',
    en: 'A good-enough decision often feels lighter than a perfect one.',
  },
  {
    zh: '复杂的问题，可以暂时只保留核心。',
    en: 'A complex problem can temporarily be reduced to its core.',
  },
  {
    zh: '精力不足时，降低难度不是退步。',
    en: 'When energy is low, lowering the difficulty is not a setback.',
  },
  {
    zh: '对自己宽松，也是一种实际安排。',
    en: 'Being gentler with yourself can also be a practical arrangement.',
  },
  {
    zh: '今天照顾好基本需要，就已经足够。',
    en: 'Meeting basic needs today can be enough.',
  },
  {
    zh: '不想继续想的事，可以暂时关闭。',
    en: 'Something you no longer want to think about can stay closed for now.',
  },
  {
    zh: '安静地过完今天，也是一种完成。',
    en: 'Getting through today quietly is also a kind of completion.',
  },
  {
    zh: '有些事情，等条件成熟再看更合适。',
    en: 'Some things are better revisited when the conditions are right.',
  },
  {
    zh: '暂时无法推进，通常不需要反复用力。',
    en: 'When progress is not possible yet, repeated effort may not be needed.',
  },
  {
    zh: '等待外部变化时，注意力可以收回来。',
    en: 'While waiting for external change, your attention can return to you.',
  },
  {
    zh: '没必要把每个担心都变成任务。',
    en: 'Not every worry needs to become a task.',
  },
  {
    zh: '不是所有问题，都值得今天处理。',
    en: 'Not every question is worth handling today.',
  },
  {
    zh: '不重要的决定，保留余地就够了。',
    en: 'For a minor decision, leaving some flexibility can be enough.',
  },
  {
    zh: '今天的计划，可以比平时更短。',
    en: 'Today’s plan can be shorter than usual.',
  },
  {
    zh: '一次只看一步，事情会更具体。',
    en: 'Looking at one step at a time can make things more concrete.',
  },
  {
    zh: '有人可以分担时，不必独自整理全部。',
    en: 'When someone can share the load, you need not sort everything alone.',
  },
  {
    zh: '联系信任的人，也是一种稳妥选择。',
    en: 'Reaching out to someone you trust can be a steady option.',
  },
  {
    zh: '不知道怎么说时，一句近况就够了。',
    en: 'When words are hard, a brief update can be enough.',
  },
  {
    zh: '被理解不需要从完整解释开始。',
    en: 'Being understood does not require a complete explanation at first.',
  },
  {
    zh: '今天的沉默，不等于与人失去联系。',
    en: 'Being quiet today does not mean losing connection with others.',
  },
  {
    zh: '需要陪伴时，开口本身就有价值。',
    en: 'When companionship is needed, speaking up has value in itself.',
  },
  {
    zh: '想说的话，也可以先留在草稿里。',
    en: 'What you want to say can stay in a draft for now.',
  },
  {
    zh: '没有马上回复，不代表关系出了问题。',
    en: 'A delayed reply does not mean something is wrong with the relationship.',
  },
  {
    zh: '一段短暂的陪伴，也可能很有分量。',
    en: 'A brief moment with someone can still carry real weight.',
  },
  {
    zh: '让可信任的人知道近况，已经足够。',
    en: 'Letting someone trustworthy know how things are can be enough.',
  },
  {
    zh: '今天不想社交，也可以保留一点联系。',
    en: 'If socializing feels like too much today, a small connection can remain.',
  },
  {
    zh: '需要支持时，开口并不需要充分理由。',
    en: 'Reaching out for support does not require a fully formed reason.',
  },
  {
    zh: '此刻能做的事，也许只是喝口水。',
    en: 'What feels possible right now may be only a sip of water.',
  },
  {
    zh: '一顿简单的饭，也是在照顾自己。',
    en: 'A simple meal is also a way of caring for yourself.',
  },
  {
    zh: '房间里多一点光，视线也多一点余地。',
    en: 'A little more light gives the eyes a bit more room.',
  },
  {
    zh: '换一种坐姿，也是给身体一点回应。',
    en: 'A different sitting position is one small response to the body.',
  },
  {
    zh: '短暂走动，也可以只是活动一下身体。',
    en: 'A brief walk can simply be a little movement for the body.',
  },
  {
    zh: '简单洗漱，也可以算作照顾自己。',
    en: 'Simple washing up can count as caring for yourself.',
  },
  {
    zh: '身体缓下来时，思绪不必继续加速。',
    en: 'As the body slows down, thoughts need not keep speeding up.',
  },
  {
    zh: '困倦的时候，可以先把问题放到一边。',
    en: 'When sleepiness arrives, the question can be set aside for now.',
  },
  {
    zh: '今天的节奏，可以由此刻的体力决定。',
    en: 'Today’s pace can follow the energy available right now.',
  },
  {
    zh: '窗边坐一会儿，也可以只是换个环境。',
    en: 'Sitting by the window for a while can simply change the setting.',
  },
  {
    zh: '一件五分钟的小事，也可以算作今天。',
    en: 'A five-minute task can still count as part of today.',
  },
  {
    zh: '开始得很小，并不影响它是真实进展。',
    en: 'Starting very small does not make the progress any less real.',
  },
  {
    zh: '只打开文件，也算是靠近了一点。',
    en: 'Even opening the file counts as moving a little closer.',
  },
  {
    zh: '把问题写成一句话，已经缩小了范围。',
    en: 'Putting the question into one sentence has already narrowed its scope.',
  },
  {
    zh: '做到最基本的版本，也可以停下。',
    en: 'The most basic version can be enough of a stopping point.',
  },
  {
    zh: '事情未必需要一次完成。',
    en: 'Things do not always need to be finished in one go.',
  },
  {
    zh: '今天只留下一个下一步，就很清楚了。',
    en: 'Leaving one clear next step for today can be enough.',
  },
  {
    zh: '没有合适的下一步，暂停也合理。',
    en: 'When no suitable next step appears, pausing is reasonable.',
  },
  {
    zh: '最小版本也有它的实际价值。',
    en: 'The smallest version still has practical value.',
  },
  {
    zh: '做完一点就收手，也是一种边界。',
    en: 'Stopping after a little progress can be a boundary, too.',
  },
  {
    zh: '注意力散开时，一次只顾一处就够了。',
    en: 'When attention scatters, one place at a time can be enough.',
  },
  {
    zh: '今天不适合决定的事，可以留到以后。',
    en: 'A decision that does not fit today can wait until later.',
  },
  {
    zh: '反复出现的念头，不一定需要新答案。',
    en: 'A recurring thought does not always need a new answer.',
  },
  {
    zh: '已经做过的判断，不必因为念头重来就推翻。',
    en: 'A judgment already made need not be overturned because the thought returns.',
  },
  {
    zh: '不确定感回来，不代表原决定有问题。',
    en: 'The return of uncertainty does not mean the original decision was wrong.',
  },
  {
    zh: '新信息不多时，继续关闭也很稳妥。',
    en: 'When there is little new information, keeping it closed is still reasonable.',
  },
  {
    zh: '容易修改的事，不必提前想得太远。',
    en: 'Something easy to change does not need much advance analysis.',
  },
  {
    zh: '允许答案暂时不完整，可以省下力气。',
    en: 'Letting an answer remain incomplete for now can save some energy.',
  },
  {
    zh: '有些问题只是经过脑海，不需要接住。',
    en: 'Some questions merely pass through the mind and need not be caught.',
  },
  {
    zh: '思绪很多时，记录比记住更省力。',
    en: 'When thoughts multiply, writing them down takes less effort than holding them.',
  },
  {
    zh: '今天的感受，可以只被看见，不被处理。',
    en: 'Today’s feelings can simply be noticed without being processed.',
  },
  {
    zh: '情绪没有结论，也仍然是有效信息。',
    en: 'An emotion can still be valid information without reaching a conclusion.',
  },
  {
    zh: '一时说不清楚，并不妨碍它真实存在。',
    en: 'Not having words yet does not make the experience less real.',
  },
  {
    zh: '对当下没有评价，也是一种空间。',
    en: 'Leaving the present unjudged can make a little space.',
  },
  {
    zh: '现在的自己，不需要达到某种标准。',
    en: 'Who you are right now does not need to meet a standard.',
  },
  {
    zh: '今天的价值，不由完成数量决定。',
    en: 'The value of today is not measured by how much gets done.',
  },
  {
    zh: '效率不高的一天，也不是欠下的债。',
    en: 'A less productive day is not a debt owed later.',
  },
  {
    zh: '暂时没有兴趣，不必立刻找原因。',
    en: 'A temporary lack of interest does not need an immediate explanation.',
  },
  {
    zh: '感觉平淡时，也可以让一天自然经过。',
    en: 'When things feel flat, the day can simply pass as it is.',
  },
  {
    zh: '平常的一天，也有安静经过的空间。',
    en: 'An ordinary day also has room to pass quietly.',
  },
  {
    zh: '休息之后再看，决定仍然在那里。',
    en: 'The decision will still be there after some rest.',
  },
  {
    zh: '明天的精力，不必由今天提前借用。',
    en: 'Tomorrow’s energy does not need to be borrowed today.',
  },
  {
    zh: '有些事留到明天，成本未必很高。',
    en: 'The cost of leaving some things until tomorrow may be small.',
  },
  {
    zh: '今天已经承受的部分，也值得被算进去。',
    en: 'What today has already asked of you deserves to be counted.',
  },
  {
    zh: '清楚的边界，也能少留一项负担。',
    en: 'Clear boundaries can leave one fewer burden to carry.',
  },
  {
    zh: '不属于今天的事，可以继续留在以后。',
    en: 'What does not belong to today can remain for later.',
  },
  {
    zh: '一天结束时，不需要给自己做结论。',
    en: 'The end of the day does not require a verdict on yourself.',
  },
  {
    zh: '此刻不必总结，今天可以只是今天。',
    en: 'No summary is needed right now; today can simply be today.',
  },
  {
    zh: '今天的空白，不需要被立刻填满。',
    en: 'Today’s empty space does not need to be filled immediately.',
  },
  {
    zh: '现在没有要处理的，也是一种清楚。',
    en: 'Having nothing to handle right now is also a form of clarity.',
  },
] as const;

export const DAILY_ENCOURAGEMENTS = DAILY_ENCOURAGEMENT_RECORDS.map(
  (encouragement) => encouragement.en,
);

function localCalendarDay(date: Date) {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) /
      MILLISECONDS_PER_DAY,
  );
}

export function encouragementForDate(
  date: Date = new Date(),
  locale: EncouragementLocale = 'en',
) {
  const index =
    (localCalendarDay(date) * ROTATION_STEP + ROTATION_OFFSET) %
    DAILY_ENCOURAGEMENT_RECORDS.length;
  const encouragement =
    DAILY_ENCOURAGEMENT_RECORDS[index] ?? DAILY_ENCOURAGEMENT_RECORDS[0];

  return locale === 'zh-CN' ? encouragement.zh : encouragement.en;
}
