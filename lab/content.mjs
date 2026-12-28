// Two invented seed shops. Names, addresses, prices and phone numbers are fictional (01632 numbers are reserved for that).
const facts = (names, values) => values.map((value, i) => ({ name: names[i], value }))

const en = {
  lang: 'en', dir: 'ltr', name: 'Peascod', tagline: 'Seeds for small gardens', description: 'Peascod sells vegetable, herb and flower seed for balconies, back yards and small plots, and writes down what worked.',
  currency: 'GBP', price: n => `£${n.toFixed(2)}`, phone: '+44 1632 960123', email: 'hello@peascod.example', whatsapp: null,
  address: { streetAddress: '14 Pod Lane', postalCode: 'AB1 2CD', addressLocality: 'Example Town', addressCountry: 'United Kingdom' }, addressLine: '14 Pod Lane, Example Town',
  menu: { '/seeds': 'Seeds', '/journal': 'Journal', '/about': 'About', '/visit': 'Visit' },
  words: { all: 'All seeds', read: 'Read', buy: 'Add to basket', inStock: 'In stock', out: 'Sold out until spring', sow: 'What to sow', notes: 'From the journal', visit: 'Visit the shop', closed: 'Closed', privacy: 'Privacy', basket: 'Basket', more: 'More', packet: 'a packet', home: 'Home', hours: 'Opening hours' },
  hero: ['Seeds for', 'small gardens'], lead: 'Twelve kinds, chosen because they give a lot in little room. Every packet is sown here before it is sold.',
  days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  hours: [[2, '10:00', '17:30'], [3, '10:00', '17:30'], [4, '10:00', '17:30'], [5, '10:00', '19:00'], [6, '09:00', '16:00']],
  factNames: ['Sow', 'Harvest', 'Spacing', 'Seeds'],
  products: [
    ['tall-pea', 'Tall Pea', 'Vegetables', 3.2, 'in', 'A climbing pea that goes up instead of out. One metre of row fills a bowl every second day in June.\nGive it strings or a net on the day you sow. Pick often, and it keeps flowering.', ['March to May', 'June to August', '5 cm', 'about 60']],
    ['breakfast-radish', 'Breakfast Radish', 'Roots', 2.4, 'in', 'Long, mild and ready in four weeks. The first thing to sow, and the best one to give to a child.\nSow a short row every two weeks. A radish that waits too long turns hot and hollow.', ['March to September', '4 weeks later', '3 cm', 'about 300']],
    ['market-tomato', 'Market Tomato', 'Vegetables', 3.6, 'in', 'A heavy red tomato with many small chambers, good raw and better cooked.\nStart it inside, eight weeks before the last frost. It wants a stake, sun and steady water.', ['February to April, inside', 'July to October', '50 cm', 'about 25']],
    ['amber-carrot', 'Amber Carrot', 'Roots', 2.8, 'in', 'Orange and yellow roots in one packet. They stay sweet in the ground until the first hard frost.\nSow where they will stay. Carrots do not like to be moved.', ['April to July', 'July to November', '4 cm', 'about 400']],
    ['giant-sunflower', 'Giant Sunflower', 'Flowers', 2.6, 'in', 'Taller than the fence by August. Bees in summer, seeds for the birds in winter.\nProtect the young plants from snails for the first two weeks.', ['April to June', 'August to October', '45 cm', 'about 20']],
    ['candy-beetroot', 'Candy Beetroot', 'Roots', 2.9, 'in', 'Pink and white rings when you cut it, and a softer taste than the dark kind.\nThe rings fade when boiled. Slice it thin and raw, or bake it whole.', ['April to July', 'June to October', '10 cm', 'about 120']],
    ['long-red-chilli', 'Long Red Chilli', 'Vegetables', 3.4, 'out', 'Medium hot, thin skinned and easy to dry on a string.\nIt needs warmth to germinate: a shelf above a radiator is enough.', ['January to March, inside', 'August to October', '40 cm', 'about 20']],
    ['broad-basil', 'Broad Basil', 'Herbs', 2.4, 'in', 'Big soft leaves that fold over a tomato. One pot by the window is enough for two people.\nPinch out the flowers, and water in the morning.', ['April to June', 'June to September', '20 cm', 'about 250']],
    ['red-onion', 'Red Onion', 'Roots', 2.7, 'in', 'Sharp when raw, sweet when slow. It keeps in a cool room until February.\nStop watering when the leaves fall over.', ['February to April', 'August', '10 cm', 'about 200']],
    ['golden-corn', 'Golden Corn', 'Vegetables', 3.1, 'in', 'Short plants for short gardens, with one good ear each.\nPlant it in a square, not in a line. The wind has to carry the pollen from one plant to the next.', ['May', 'August to September', '35 cm', 'about 40']],
    ['field-poppy', 'Field Poppy', 'Flowers', 2.2, 'in', 'The red one from the edge of the wheat. Scatter it once and it comes back by itself.\nPress the seed down and leave it uncovered, as it needs light.', ['September or March', 'Flowers in June', 'Scatter', 'about 2,000']],
    ['winter-squash', 'Winter Squash', 'Vegetables', 3.5, 'in', 'One plant, four fruits, and soup until March.\nLet it run along the fence. Leave a piece of stem on the fruit when you cut it, and it will keep.', ['April to May', 'September to October', '100 cm', 'about 12']],
  ],
  stories: [
    ['how-deep', 'How deep is deep enough', '2026-12-12', 'Ada Pell', 'Most seed that never comes up was not bad seed. It was buried.', [
      ['p', 'Most seed that never comes up was not bad seed. It was buried. A seed carries just enough food to reach the light once, and small seed carries very little.'],
      ['h', 'The rule we use'], ['p', 'Cover a seed with soil twice as deep as the seed is wide. A radish goes in at one centimetre, a pea at three, a bean at five. Poppies and basil are only pressed down with a flat hand.'],
      ['h', 'When to break it'], ['l', 'In sandy soil, go a little deeper, as the top dries out.'], ['l', 'In heavy clay, stay shallow.'], ['l', 'In a pot indoors, stay shallow and cover the pot with glass.'],
      ['p', 'If you are not sure, sow half the packet shallow and half deep. In two weeks the row will tell you, and you will remember it better than anything written here.']]],
    ['saving-tomato-seed', 'One tomato, two hundred seeds', '2026-11-28', 'Tomas Arden', 'Keep the seed of the best fruit, not of the first one.', [
      ['p', 'Choose the plant you liked most and leave one fruit on it until it is soft. That is your seed for next year, and for most of the street.'],
      ['h', 'Three days in a jar'], ['p', 'Squeeze the seeds and their jelly into a jar with a little water. Leave it on the window sill for three days. It will smell, and a skin will form on top. Good.'], ['p', 'Rinse it in a sieve, spread the seeds on a plate and let them dry for a week. Paper sticks to them. A plate does not.'],
      ['q', 'Write the name and the year on the envelope at once. You will not remember.']]],
    ['peas-on-string', 'Peas on string', '2026-11-09', 'Ada Pell', 'Two sticks, a ball of string and half an hour in March.', [
      ['p', 'A pea holds on with tendrils thinner than thread, so it cannot climb a thick pole. Give it string and it needs no help at all.'],
      ['h', 'How we tie it'], ['l', 'Put two strong sticks in the ground, two metres apart.'], ['l', 'Run a string along the top, one in the middle and one near the soil.'], ['l', 'Tie upright strings between them, one hand apart.'],
      ['p', 'Do it on the day you sow. In May it is too late, and you will break more plants than you save.']]],
    ['four-square-metres', 'A garden on four square metres', '2026-10-20', 'Ines Rowe', 'Three beds, five kinds of seed and one salad a day from May.', [
      ['p', 'Our test garden behind the shop is smaller than a parking space. It gives one salad a day from May to October, because nothing in it stands empty.'],
      ['h', 'What goes where'], ['p', 'Leaves in the bed nearest the door, as you pick them most. Radish between slow things. Sunflowers along the north side, so that they shade the neighbour and not the lettuce.']]],
    ['first-warm-week', 'The first warm week', '2026-09-30', 'Tomas Arden', 'Everybody sows on the first warm Saturday. Wait six days.', [
      ['p', 'The air warms up in an afternoon. The soil takes a week. Seed that lies in cold wet soil rots before it wakes up.'],
      ['h', 'The hand test'], ['p', 'Lay your bare hand on the soil and count to thirty. If you want to take it away, wait. If it is only cool, sow.'], ['p', 'Water the row before you sow, not after. The seed stays where you put it.']]],
  ],
  about: ['Peascod is three people, one long table and a very small garden.', 'We buy seed from growers we have visited, sow every batch here, and sell only what came up. What did not come up goes into the journal instead.', 'A peascod is an old word for the pod of a pea.'],
  shipping: ['Delivery', 'We post on Tuesday and Friday. Orders above £20 travel free.', 'A packet that does not come up is replaced. Send us a picture of the empty row.'],
  privacy: ['We keep your name and address to send your order, and delete them after the period the tax law asks for.', 'This site has no advertising cookies and no visitor statistics.', 'To see or delete your data, write to hello@peascod.example.'],
}

const ar = {
  lang: 'ar', dir: 'rtl', name: 'بذار', tagline: 'بذور للحدائق الصغيرة', description: 'متجر بذور الخضار والأعشاب والزهور للشرفات والأحواش والحدائق الصغيرة، مع مدوّنة لما نجح عندنا.',
  currency: 'AED', price: n => `${n} د.إ`, phone: '+44 1632 960145', email: 'salam@bithar.example', whatsapp: '441632960145',
  address: { streetAddress: 'شارع الغرس 14', addressLocality: 'مدينة المثال', addressCountry: 'الإمارات' }, addressLine: 'شارع الغرس 14، مدينة المثال',
  menu: { '/seeds': 'البذور', '/journal': 'المدوّنة', '/about': 'من نحن', '/visit': 'زيارتنا' },
  words: { all: 'كل البذور', read: 'اقرأ', buy: 'أضف إلى السلة', inStock: 'متوفر', out: 'نفد حتى الربيع', sow: 'ماذا نزرع', notes: 'من المدوّنة', visit: 'زوروا المتجر', closed: 'مغلق', privacy: 'الخصوصية', basket: 'السلة', more: 'المزيد', packet: 'للعبوة', home: 'الرئيسية', hours: 'أوقات العمل' },
  hero: ['بذور', 'للحدائق الصغيرة'], lead: 'اثنا عشر صنفًا اخترناها لأنها تعطي كثيرًا في مساحة قليلة. نزرع كل دفعة هنا قبل أن نبيعها.',
  days: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  hours: [[0, '09:00', '18:00'], [1, '09:00', '18:00'], [2, '09:00', '18:00'], [3, '09:00', '18:00'], [4, '09:00', '20:00'], [6, '10:00', '16:00']],
  factNames: ['الزراعة', 'الحصاد', 'المسافة', 'عدد البذور'],
  products: [
    ['tall-pea', 'بازلاء متسلّقة', 'خضار', 15, 'in', 'تصعد إلى الأعلى ولا تأخذ مساحة. متر واحد منها يملأ وعاءً كل يومين.\nاربط لها خيوطًا يوم الزراعة، واقطفها كثيرًا لتستمر في الإزهار.', ['أكتوبر إلى يناير', 'بعد 70 يومًا', '5 سم', 'نحو 60']],
    ['breakfast-radish', 'فجل الفطور', 'جذور', 11, 'in', 'طويل وخفيف الطعم وجاهز في أربعة أسابيع. أول ما يُزرع، وأفضل ما يُعطى لطفل.\nازرع سطرًا قصيرًا كل أسبوعين.', ['سبتمبر إلى مارس', 'بعد 4 أسابيع', '3 سم', 'نحو 300']],
    ['market-tomato', 'طماطم السوق', 'خضار', 17, 'in', 'حبة حمراء ثقيلة، طيبة نيئة وأطيب مطبوخة.\nابدأها في الداخل، ثم انقلها إلى مكان مشمس مع سقي منتظم.', ['أغسطس إلى أكتوبر', 'بعد 80 يومًا', '50 سم', 'نحو 25']],
    ['amber-carrot', 'جزر عنبري', 'جذور', 13, 'in', 'جذور برتقالية وصفراء في عبوة واحدة.\nازرعه في مكانه الدائم، فالجزر لا يحب النقل.', ['سبتمبر إلى فبراير', 'بعد 75 يومًا', '4 سم', 'نحو 400']],
    ['giant-sunflower', 'دوّار الشمس العملاق', 'زهور', 12, 'in', 'أعلى من السور في نهاية الموسم. للنحل صيفًا وللطيور بعده.\nاحمِ النبتة الصغيرة من الحلزون في أول أسبوعين.', ['فبراير إلى أبريل', 'بعد 90 يومًا', '45 سم', 'نحو 20']],
    ['candy-beetroot', 'شمندر الحلقات', 'جذور', 14, 'in', 'حلقات وردية وبيضاء عند القطع، وطعم ألطف من النوع الداكن.\nقطّعه رقيقًا وكُله نيئًا، أو اشوه كاملًا.', ['أكتوبر إلى فبراير', 'بعد 60 يومًا', '10 سم', 'نحو 120']],
    ['long-red-chilli', 'فلفل أحمر طويل', 'خضار', 16, 'out', 'متوسط الحرارة ورقيق القشرة وسهل التجفيف على خيط.', ['يناير إلى مارس', 'بعد 90 يومًا', '40 سم', 'نحو 20']],
    ['broad-basil', 'ريحان عريض', 'أعشاب', 11, 'in', 'أوراق كبيرة وطرية. أصيص واحد عند النافذة يكفي شخصين.\nاقطع الأزهار، واسقه في الصباح.', ['مارس إلى مايو', 'بعد 45 يومًا', '20 سم', 'نحو 250']],
    ['red-onion', 'بصل أحمر', 'جذور', 13, 'in', 'حاد وهو نيء، وحلو حين يُطهى ببطء.\nأوقف السقي حين تميل الأوراق.', ['أكتوبر إلى ديسمبر', 'بعد 120 يومًا', '10 سم', 'نحو 200']],
    ['golden-corn', 'ذرة ذهبية', 'خضار', 14, 'in', 'نبتة قصيرة للحدائق القصيرة، وعرنوس جيد في كل نبتة.\nازرعها في مربع لا في صف، ليحمل الهواء اللقاح.', ['فبراير إلى مارس', 'بعد 80 يومًا', '35 سم', 'نحو 40']],
    ['field-poppy', 'شقائق الحقول', 'زهور', 10, 'in', 'الزهرة الحمراء من طرف حقل القمح. انثرها مرة وتعود وحدها.', ['نوفمبر', 'تزهر في مارس', 'نثرًا', 'نحو 2000']],
    ['winter-squash', 'قرع الشتاء', 'خضار', 16, 'in', 'نبتة واحدة وأربع ثمار وحساء طوال الموسم.\nاترك جزءًا من الساق على الثمرة عند القطف لتبقى مدة أطول.', ['أغسطس إلى سبتمبر', 'بعد 100 يوم', '100 سم', 'نحو 12']],
  ],
  stories: [
    ['how-deep', 'ما العمق المناسب للبذرة؟', '2026-12-12', 'ليلى حداد', 'معظم البذور التي لا تنبت ليست رديئة، بل مدفونة أكثر من اللازم.', [
      ['p', 'معظم البذور التي لا تنبت ليست رديئة، بل مدفونة أكثر من اللازم. تحمل البذرة غذاءً يكفيها لتصل إلى الضوء مرة واحدة.'], ['h', 'القاعدة التي نتبعها'], ['p', 'غطّ البذرة بتراب سمكه ضعف عرضها. الفجل على عمق سنتيمتر واحد، والبازلاء على ثلاثة، والفول على خمسة.'], ['h', 'متى نخالفها'], ['l', 'في التربة الرملية انزل أكثر قليلًا، لأن السطح يجف.'], ['l', 'في التربة الطينية ابقَ قريبًا من السطح.'], ['p', 'إن لم تكن متأكدًا فازرع نصف العبوة قريبًا ونصفها عميقًا، وبعد أسبوعين يخبرك السطر.']]],
    ['saving-tomato-seed', 'حبة طماطم ومئتا بذرة', '2026-11-28', 'سامر نجم', 'احتفظ ببذور أفضل ثمرة لا أول ثمرة.', [
      ['p', 'اختر النبتة التي أعجبتك أكثر واترك عليها ثمرة حتى تلين.'], ['h', 'ثلاثة أيام في مرطبان'], ['p', 'اعصر البذور في مرطبان مع قليل من الماء واتركها ثلاثة أيام، ثم اغسلها وجففها على صحن أسبوعًا.'], ['q', 'اكتب الاسم والسنة على الظرف فورًا، فلن تتذكر.']]],
    ['peas-on-string', 'بازلاء على خيط', '2026-11-09', 'ليلى حداد', 'عودان وبكرة خيط ونصف ساعة.', [
      ['p', 'تمسك البازلاء بخيوط أرفع من الشعرة، فلا تستطيع تسلّق عود غليظ. أعطها خيطًا ولن تحتاج إلى مساعدة.'], ['l', 'ثبّت عودين قويين بينهما متران.'], ['l', 'مدّ خيطًا في الأعلى وآخر في الوسط وثالثًا قرب التراب.'], ['l', 'اربط خيوطًا عمودية بينها.']]],
    ['four-square-metres', 'حديقة في أربعة أمتار مربعة', '2026-10-20', 'هدى سالم', 'ثلاثة أحواض وخمسة أصناف وسلطة كل يوم.', [['p', 'حديقة التجربة خلف المتجر أصغر من موقف سيارة، وتعطي سلطة كل يوم لأن لا شيء فيها يبقى فارغًا.'], ['h', 'أين نضع ماذا'], ['p', 'الورقيات في الحوض الأقرب إلى الباب، والفجل بين الأصناف البطيئة، ودوّار الشمس في الجهة الشمالية.']]],
    ['first-warm-week', 'أول أسبوع معتدل', '2026-09-30', 'سامر نجم', 'يزرع الجميع في أول يوم جميل. انتظر ستة أيام.', [['p', 'يعتدل الهواء في ساعات، أما التربة فتحتاج إلى أسبوع.'], ['h', 'اختبار اليد'], ['p', 'ضع يدك على التراب وعُدّ إلى ثلاثين. إن أردت رفعها فانتظر، وإن كان التراب معتدلًا فازرع.']]],
  ],
  about: ['بذار ثلاثة أشخاص وطاولة طويلة وحديقة صغيرة جدًا.', 'نشتري البذور من مزارعين زرناهم، ونزرع كل دفعة هنا، ولا نبيع إلا ما نبت.', 'البذار في العربية هو الحَبّ الذي يُزرع، ووقت زراعته.'],
  shipping: ['التوصيل', 'نرسل الطلبات يومي الأحد والأربعاء. التوصيل مجاني فوق 100 درهم.', 'العبوة التي لا تنبت نستبدلها. أرسلوا لنا صورة السطر الفارغ.'],
  privacy: ['نحتفظ بالاسم والعنوان لإرسال الطلب، ثم نحذفهما بعد المدة التي يطلبها القانون.', 'لا توجد في الموقع ملفات إعلانية ولا إحصاءات زوار.', 'لرؤية بياناتكم أو حذفها اكتبوا إلى salam@bithar.example.'],
}

for (const s of [en, ar]) {
  s.products = s.products.map(([id, title, category, price, stock, text, f]) => ({ id, title, category, price, stock, text, facts: facts(s.factNames, f) }))
  s.stories = s.stories.map(([id, title, date, author, summary, body]) => ({ id, title, date, author, summary, body }))
}
export const sites = { en, ar }
