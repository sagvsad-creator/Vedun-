import type { PlayerMotivationId } from './events';
import type { LanguageCode } from './i18n';
import type { BestiaryEntry } from '../systems/bestiary';
import type { QuestNodeId } from '../systems/questGraph';

type LangTextMap = Partial<Record<LanguageCode, string>> & { en: string; ru: string };

const SPEAKER_NAMES: Record<'zoryana' | 'miroslav' | 'shrine' | 'leshy', LangTextMap> = {
  zoryana: {
    en: 'ZORYANA THE HERBALIST',
    ru: 'ЗНАХАРКА ЗОРЯНА',
    uk: 'ЗНАХАРКА ЗОРЯНА',
    pl: 'ZIELARKA ZORYANA',
    fr: 'ZORYANA L’HERBORISTE',
    de: 'KRÄUTERHEXE ZORYANA',
    es: 'ZORYANA LA HERBOLARIA',
    pt: 'ZORYANA, A ERVANÁRIA',
    it: 'ZORYANA L’ERBORISTA',
    zh: '草药师佐里亚娜',
    ja: '薬草師ゾリャーナ',
    vi: 'THẦY THUỐC ZORYANA',
    ar: 'زوريانا العشّابة',
    fa: 'زوریانا گیاه‌شناس',
    elv: 'ZORYANA OLVA-ARWEN',
    orc: 'ZORYANA HERB-WITCH',
  },
  miroslav: {
    en: 'ELDER MIROSLAV',
    ru: 'СТАРОСТА МИРОСЛАВ',
    uk: 'СТАРОСТА МИРОСЛАВ',
    pl: 'SOŁTYS MIROSŁAW',
    fr: 'ANCIEN MIROSLAV',
    de: 'ÄLTESTER MIROSLAV',
    es: 'ANCIANO MIROSLAV',
    pt: 'ANCIÃO MIROSLAV',
    it: 'ANZIANO MIROSLAV',
    zh: '长老米罗斯拉夫',
    ja: '長老ミロスラフ',
    vi: 'TRƯỞNG LÀNG MIROSLAV',
    ar: 'الشيخ ميروسلاف',
    fa: 'ریش‌سفید میروسلاو',
    elv: 'MIROSLAV ANÁR',
    orc: 'CHIEF MIROSLAV',
  },
  shrine: {
    en: 'SPIRIT OF ZBRUCH',
    ru: 'ДУХ ЗБРУЧСКОГО ИДОЛА',
    uk: 'ДУХ ЗБРУЦЬКОГО ІДОЛА',
    pl: 'DUCH POSĄGU ZBRUCZA',
    fr: 'ESPRIT DE ZBROUTCH',
    de: 'GEIST VON SBRUTSCH',
    es: 'ESPÍRITU DE ZBRUCH',
    pt: 'ESPÍRITO DE ZBRUCH',
    it: 'SPIRITO DI ZBRUCH',
    zh: '兹布鲁奇神像之灵',
    ja: 'ズブルチの霊魂',
    vi: 'LINH HỒN THẦN ZBRUCH',
    ar: 'روح صنم زبروتش',
    fa: 'روح بت زبروچ',
    elv: 'FËA ZBRUCH',
    orc: 'ZBRUCH STONE-GHOST',
  },
  leshy: {
    en: 'ANCIENT LESHY',
    ru: 'ДРЕВНИЙ ЛЕШИЙ',
    uk: 'ПРАДАВНІЙ ЛІСОВИК',
    pl: 'PRADAWNY LESZY',
    fr: 'ANCIEN LECHY',
    de: 'URALTER LESZY',
    es: 'ANTIGUO LESHY',
    pt: 'LESHY ANCIÃO',
    it: 'ANTICO LESHY',
    zh: '太古林精',
    ja: '古のレーシィ',
    vi: 'CỔ THẦN LESHY',
    ar: 'ليشي القديم',
    fa: 'لشی باستانی',
    elv: 'TAUR-HÎR ORCHAL',
    orc: 'OLD BARK-BOSS',
  },
};

export const DIALOGUE_TEXTS: Record<string, LangTextMap> = {
  ZORYANA_GREET: {
    en: 'Crow’s Eye dries slowly in this cursed fog. That Nav Brand beneath your collar is waking—light the three Zbruch braziers before night falls.',
    ru: 'Вороний глаз едва сохнет в этом мороке. Метка Нави под твоим воротом просыпается — зажги три чаши у Збруча до наступления ночи.',
    uk: 'Вороняче око ледь сохне в цьому мороці. Мітка Наві прокидається — запали три чаші біля Збруча до настання ночі.',
    pl: 'Wronie Oko schnie powoli w tej przeklętej mgle. Znamię Nawi budzi się pod twoim kołnierzem — zapal trzy znicze Zbrucza przed nocą.',
    fr: 'L’Œil-de-Corbeau sèche à peine dans cette brume maudite. La Marque de Nav s’éveille sous ton col — allume les trois braseros de Zbroutch avant la nuit.',
    de: 'Krähenauge trocknet kaum in diesem verfluchten Nebel. Das Naw-Mal unter deinem Kragen erwacht — entzünde vor Einbruch der Nacht die drei Sbrutsch-Schalen.',
    es: 'El Ojo de Cuervo apenas seca en esta niebla maldita. La Marca de Nav despierta bajo tu cuello — enciende los tres braseros de Zbruch antes de la noche.',
    pt: 'O Olho-de-Corvo seca devagar nesta névoa. A Marca de Nav desperta sob sua gola — acenda os três braseiros de Zbruch antes que a noite caia.',
    it: 'L’Occhio di Corvo asciuga a fatica in questa nebbia. Il Marchio di Nav si desta — accendi i tre bracieri di Zbruch prima che scenda la notte.',
    zh: '乌鸦眼草在诅咒迷雾中难以晒干。你领下的幽冥烙印正在苏醒——入夜前点燃兹布鲁奇的三座火盆吧。',
    ja: '呪われた霧でカラスノメが乾かぬ。襟元のナヴィの烙印が疼く――夜が来る前にズブルチの三つの火鉢を灯せ。',
    vi: 'Cỏ Mắt Quạ khó khô trong làn sương nguyền rủa này. Ấn ký Nav dưới cổ áo ngươi đang thức tỉnh — hãy thắp ba lò hương Zbruch trước khi đêm xuống.',
    ar: 'عين الغراب بالكاد تجف في هذا الضباب الملعون. وسْم ناف يستيقظ تحت ياقتك — أشعل مواقد زبروتش الثلاثة قبل حلول الليل.',
    fa: 'گیاه چشم‌کلاغ در این مه نفرین‌شده دیر خشک می‌شود. داغ ناو زیر یقه تو بیدار شده — پیش از شب سه آتشدان زبروچ را روشن کن.',
    elv: 'Hên-Craban lá-parthas mi híth. Teith-Morgul cuina — calad naur vinya Zbruch or fuin.',
    orc: 'BOG-WEED STAYS WET IN DIS CURSED FOG! BLOOD-BRAND BURNS — LIGHT DA THREE FIRE-POTS AT ZBRUCH BEFORE BLACK NIGHT!',
  },
  ZORYANA_GREET_SISTER: {
    en: 'Your sister’s amber comb washed ashore below the Zbruch stones three winters ago. She walked north chanting against the fog.',
    ru: 'Янтарный гребень твоей сестры вынесло к камням Збруча три зимы назад. Она ушла на север, шепча заговор от тумана.',
    uk: 'Бурштиновий гребінь твоєї сестри винесло до каменів Збруча три зими тому. Вона пішла на північ, шепочучи замовляння від туману.',
    pl: 'Bursztynowy grzebień twojej siostry woda wyrzuciła pod Zbruczem trzy zimy temu. Poszła na północ, szepcząc zaklęcie przeciw mgle.',
    fr: 'Le peigne d’ambre de ta sœur s’est échoué sous les pierres de Zbroutch il y a trois hivers. Elle est partie au nord en psalmodiant contre le brouillard.',
    de: 'Der Bernsteinkamm deiner Schwester wurde vor drei Wintern unter den Sbrutsch-Steinen angeschwemmt. Sie ging flüsternd gen Norden in den Nebel.',
    es: 'El peine de ámbar de tu hermana llegó a las piedras de Zbruch hace tres inviernos. Marchó al norte recitando conjuros contra la bruma.',
    pt: 'O pente de âmbar de sua irmã deu à margem sob as pedras de Zbruch há três invernos. Ela seguiu para o norte entoando um feitiço contra a névoa.',
    it: 'Il pettine d’ambra di tua sorella si arenò sotto le pietre di Zbruch tre inverni fa. Camminò a nord salmodiando contro la nebbia.',
    zh: '三年前的冬天，你妹妹的琥珀梳漂到了兹布鲁奇石碑下。她念着驱雾咒语向北走去。',
    ja: '三度目の冬前、お前の妹の琥珀の櫛がズブルチの石の下へ流れ着いた。彼女は霧への呪文を唱えながら北へ歩み去ったのだ。',
    vi: 'Chiếc lược hổ phách của em gái ngươi trôi dạt dưới bia đá Zbruch từ ba mùa đông trước. Nàng đi về phương bắc, miệng lẩm bẩm chú giải sương mù.',
    ar: 'مشط أختك الكهرماني جرفته المياه تحت أحجار زبروتش منذ ثلاثة شتاءات. سارت شمالاً وهي ترتل تعويذة ضد الضباب.',
    fa: 'شانه کهربایی خواهرت سه زمستان پیش کنار سنگ‌های زبروچ پیدا شد. او در حالی که وردی ضد مه می‌خواند به سوی شمال رفت.',
    elv: 'Thêl lîn mir-glîn tolthannen Zbruch nel rhîw io. Mennas forod, linda lín nu híth.',
    orc: 'YER SISTER’S SHINY COMB WASHED UP BY ZBRUCH THREE WINTERS AGO! SHE MARCHED NORTH MUTTERIN’ SPELLS AT DA FOG!',
  },
  ZORYANA_GREET_DEBT: {
    en: 'So you came for the blood silver your brother died earning? Miroslav keeps the coin chest, yet Zbruch stones keep the tally.',
    ru: 'Ты пришёл за кровавым серебром, за которое сложил голову твой побратим? Сундук у Мирослава, но счёт ведёт камень Збруча.',
    uk: 'Ти прийшов по криваве срібло, за яке наклав головою твій побратим? Скриня у Мирослава, та лік веде камінь Збруча.',
    pl: 'Przyszedłeś po krwawe srebro, za które zginął twój brat? Skrzynię trzyma Mirosław, lecz rachunek znają kamienie Zbrucza.',
    fr: 'Tu viens réclamer l’argent du sang pour lequel ton frère d’armes est tombé ? Miroslav garde le coffre, mais les pierres de Zbroutch tiennent les comptes.',
    de: 'Du kommst für das Blutsilber, für das dein Waffenbruder fiel? Miroslav hütet die Truhe, doch die Sbrutsch-Steine führen Buch.',
    es: '¿Vienes por la plata de sangre por la que murió tu hermano? Miroslav guarda el cofre, pero las piedras de Zbruch llevan la cuenta.',
    pt: 'Veio buscar a prata de sangue que custou a vida do seu irmão? Miroslav guarda o baú, mas as pedras de Zbruch mantêm a conta.',
    it: 'Sei venuto per l’argento di sangue per cui morì tuo fratello? Miroslav custodisce lo scrigno, ma le pietre di Zbruch tengono il conto.',
    zh: '你是为战友用命换来的血银而来的吗？钱箱在米罗斯拉夫手里，但兹布鲁奇的石碑才记着真正的账。',
    ja: '盟友が命と引き換えにした血の銀貨を取りに来たか？箱を握るのはミロスラフだが、勘定を刻むのはズブルチの石だ。',
    vi: 'Ngươi đến đòi món bạc máu mà huynh đệ ngươi đã bỏ mạng sao? Miroslav giữ rương tiền, nhưng bia đá Zbruch mới ghi sổ nợ.',
    ar: 'أتيت تطلب فضة الدم التي مات أخوك من أجلها؟ ميروسلاف يحتفظ بالصندوق، لكن حجارة زبروتش تحفظ الحساب.',
    fa: 'برای نقره خونی آمده‌ای که همرزمت جانش را پای آن داد؟ صندوق دست میروسلاو است، اما سنگ‌های زبروچ حساب را نگه می‌دارند.',
    elv: 'Túliel an celeb-sereg muindor lîn? Miroslav hebia i-thîn, dan gond Zbruch nóta.',
    orc: 'COME FOR DA BLOOD-SILVER YER BROTHER DIED FER? MIROSLAV SITS ON DA CHEST, BUT ZBRUCH STONES KEEP DA SCORE!',
  },
  ZORYANA_BROTHER_THANKS: {
    en: 'Take these marsh herbs for your blade oils. Follow the claw trail north toward the Zbruch idol.',
    ru: 'Возьми болотные травы для масел. Иди по когтистому следу на север — к идолу Збруча.',
    uk: 'Візьми болотні трави для олій. Іди по пазуристому сліду на північ — до ідола Збруча.',
    pl: 'Weź te bagienne zioła na oleje. Idź po śladach pazurów na północ ku posągowi Zbrucza.',
    fr: 'Prends ces herbes des marais pour tes huiles. Suis la piste griffée vers le nord jusqu’à l’idole de Zbroutch.',
    de: 'Nimm diese Sumpfkräuter für deine Klingenöle. Folge der Krallenspur nach Norden zum Sbrutsch-Idol.',
    es: 'Toma estas hierbas del pantano para tus aceites. Sigue el rastro de garras al norte hacia el ídolo de Zbruch.',
    pt: 'Pegue estas ervas do pântano para seus óleos. Siga a trilha de garras para o norte até o ídolo de Zbruch.',
    it: 'Prendi queste erbe di palude per gli oli. Segui le tracce di artigli a nord verso l’idolo di Zbruch.',
    zh: '收下这些沼泽草药调制剑油吧。顺着爪痕向北，前往兹布鲁奇神像。',
    ja: '剣油のためにこの湿地の薬草を持ってゆけ。北のズブルチ像へ続く爪痕を辿るのだ。',
    vi: 'Hãy nhận số thảo mộc đầm lầy này để chế dầu bôi kiếm. Lần theo dấu móng vuốt về phía bắc tới tượng thần Zbruch.',
    ar: 'خذ أعشاب المستنقع هذه لزيوت نصلك. اتبع أثر المخالب شمالاً نحو صنم زبروتش.',
    fa: 'این گیاهان باتلاق را برای روغن تیغه ببر. رد چنگال‌ها را به شمال تا بت زبروچ دنبال کن.',
    elv: 'Mabo i-nimp aegol an megil lîn. Apho i-rîn forod na Zbruch.',
    orc: 'TAKE DESE BOG-HERBS FER BLADE-GREASE! FOLLOW CLAW TRACKS NORTH TO DA ZBRUCH TOTEM!',
  },
  ZORYANA_REVEALS_ELDER: {
    en: 'Use your Vedun Sense [E] at the Zbruch stones. You will smell whose blood sealed the Leshy’s oath.',
    ru: 'Включи ведунье чутьё [E] у камней Збруча — сразу почуешь, чьей кровью скреплена клятва Лешему.',
    uk: 'Увімкни відунське чуття [E] біля каменів Збруча — вчуєш, чиєю кров’ю скріплено клятву Лісовику.',
    pl: 'Użyj Zmysłu Wiedźmina [E] przy kamieniach Zbrucza. Wyczujesz, czyją krwią przypieczętowano pakt z Leszym.',
    fr: 'Éveille ton Sens de Vedun [E] aux pierres de Zbroutch. Tu sentiras quel sang a scellé le pacte du Lechy.',
    de: 'Nutze deinen Wedun-Sinn [E] bei den Sbrutsch-Steinen. Du wirst wittern, wessen Blut den Pakt mit dem Leszy besiegelte.',
    es: 'Usa tu Sentido de Vedun [E] en las piedras de Zbruch. Olerás qué sangre selló el pacto del Leshy.',
    pt: 'Use seu Sentido Vedun [E] nas pedras de Zbruch. Sentirá qual sangue selou o pacto do Leshy.',
    it: 'Usa il Senso da Vedun [E] presso le pietre di Zbruch. Sentirai il sangue che sigillò il patto del Leshy.',
    zh: '在兹布鲁奇石碑处开启巫猎感知 [E]，你会嗅出是谁的血封存了与林精的誓约。',
    ja: 'ズブルチの石の前でヴェドゥンの感知 [E] を使え。誰の血がレーシィとの誓約を結んだか嗅ぎ取れるはずだ。',
    vi: 'Dùng Giác Quan Vedun [E] tại bia đá Zbruch. Ngươi sẽ ngửi thấy máu của kẻ nào đã niêm phong lời thề với Leshy.',
    ar: 'استخدم حاسة الفيدون [E] عند أحجار زبروتش، وستشتمّ دم من ختم عهد ليشي.',
    fa: 'حس ودون [E] را کنار سنگ‌های زبروچ به کار بینداز؛ بوی خونی که پیمان لشی را مهر کرده حس خواهی کرد.',
    elv: 'Edro Hên-Súla [E] mi Zbruch. Hosto sereg man teithas i-gweth.',
    orc: 'USE BLOOD-SNIFF [E] AT ZBRUCH STONES! SMELL WHOSE BLOOD PAID DA TREE-DEMON PACT!',
  },
  ZORYANA_REVEALS_SISTER: {
    en: 'Kindle the three braziers around Zbruch with Svarog flame—she left a birchbark scroll carved on the northern post.',
    ru: 'Разожги три чаши у идола знаком Сварога — она оставила берестяную грамоту на северном резном столбе.',
    uk: 'Запали три чаші біля ідола знаком Сварога — вона залишила берестяну грамоту на північному різьбленому стовпі.',
    pl: 'Rozpal trzy znicze wokół Zbrucza ogniem Swaroga — zostawiła zwój z kory brzozowej na północnym słupie.',
    fr: 'Allume les trois braseros de Zbroutch par le signe de Svarog — elle a laissé une écorce gravée sur le pilier nord.',
    de: 'Entzünde die drei Sbrutsch-Schalen mit Swarog-Feuer — sie hinterließ eine Birkenrindenrolle am nördlichen Pfahl.',
    es: 'Enciende los tres braseros de Zbruch con fuego de Svarog; dejó un pergamino de abedul en el poste del norte.',
    pt: 'Acenda os três braseiros de Zbruch com a chama de Svarog — ela deixou um pergaminho no poste norte.',
    it: 'Accendi i tre bracieri di Zbruch con il fuoco di Svarog: ha lasciato una corteccia incisa sul palo a nord.',
    zh: '用斯瓦罗格之火点燃兹布鲁奇周围的三座火盆——她在北面的木柱上留下了桦皮卷轴。',
    ja: 'スヴァローグの炎でズブルチ周囲の三つの火鉢を灯せ――彼女は北の柱に白樺の書を残したのだ。',
    vi: 'Thắp sáng ba lò hương quanh Zbruch bằng lửa Svarog — nàng đã để lại cuộn vỏ bạch dương khắc trên cột phía bắc.',
    ar: 'أشعل المواقد الثلاثة حول زبروتش بشعلة سفاروغ — لقد تركت مخطوطة لحاء بتولا على العمود الشمالي.',
    fa: 'سه آتشدان زبروچ را با شعله اسواروگ روشن کن — او طوماری روی ستون شمالی به جا گذاشته است.',
    elv: 'Calad i-nel naur Zbruch na Svarog — teithas brethil mi tham forod.',
    orc: 'BURN DA THREE ZBRUCH POTS WITH SVAROG FIRE! SHE CARVED A BARK-NOTE ON DA NORTH POST!',
  },
  ZORYANA_ALLY_LINE: {
    en: 'The Nav Brand burns brighter on your chest. Keep your Swallow draught close.',
    ru: 'Метка Нави горит ярче на твоей груди. Держи отвар Ласточки под рукой.',
    uk: 'Мітка Наві горить яскравіше на твоїх грудях. Тримай зілля Ластівки напоготові.',
    pl: 'Znamię Nawi płonie mocniej na twej piersi. Trzymaj Jaskółkę pod ręką.',
    fr: 'La Marque de Nav brûle plus fort sur ta poitrine. Garde l’Hirondelle à portée.',
    de: 'Das Naw-Mal brennt heller auf deiner Brust. Halte deinen Schwalbentrank bereit.',
    es: 'La Marca de Nav arde más fuerte en tu pecho. Ten cerca tu poción Golondrina.',
    pt: 'A Marca de Nav arde mais forte no seu peito. Mantenha a poção Andorinha por perto.',
    it: 'Il Marchio di Nav arde più vivo sul petto. Tieni pronta la Rondine.',
    zh: '你胸口的幽冥烙印越烧越旺，把燕子魔药带在手边。',
    ja: '胸のナヴィの烙印が一層熱く燃えている。燕の霊薬を常に手元に。',
    vi: 'Ấn ký Nav rực cháy hơn trên ngực ngươi. Hãy giữ bình thuốc Nhạn bên mình.',
    ar: 'وسم ناف يتوهج أشد على صدرك. أبقِ جرعة السنونو قريبة.',
    fa: 'داغ ناو روی سینه‌ات تندتر می‌سوزد. معجون پرستو را نزدیک نگه دار.',
    elv: 'Teith-Morgul rína mi amboss lîn. Hebia i-lim Tuilind.',
    orc: 'BLOOD-BRAND GLOWS HOTTA! KEEP HEAL-BREW CLOSE!',
  },
  ZORYANA_GIVES_HERB: {
    en: 'Fresh hellebore from the creek—coat your silver blade before facing the antlers.',
    ru: 'Свежий чемеричник с ручья — смажь серебряный клинок перед рогатым зверем.',
    uk: 'Свіжа чемериця з ручая — змасти срібний клинок перед рогатим звіром.',
    pl: 'Świeży ciemiernik znad strumienia — natrzyj srebrne ostrze przed rogatą bestią.',
    fr: 'De l’ellébore frais du ruisseau — enduis ta lame d’argent avant d’affronter les bois.',
    de: 'Frische Nieswurz vom Bach — bestreiche die Silberklinge vor dem Gehörnten.',
    es: 'Eléboro fresco del arroyo — unta tu hoja de plata antes de enfrentar al astado.',
    pt: 'Heléboro fresco do riacho — unte sua lâmina de prata antes de encarar os chifres.',
    it: 'Elleboro fresco dal ruscello — ungi la lama d’argento prima delle corna.',
    zh: '溪边采的新鲜藜芦——迎战鹿角巨妖前先给银剑涂油。',
    ja: '小川で摘んだ新鮮なクリスマスローズだ。角持つ魔物と対峙する前に銀剣に塗っておけ。',
    vi: 'Thảo mộc tươi từ bờ suối — hãy bôi lên kiếm bạc trước khi đối đầu quái vật có sừng.',
    ar: 'خربق طازج من الجدول — ادهن نصلك الفضي قبل مواجهة ذي القرون.',
    fa: 'خربق تازه از کنار جویبار — پیش از رویارویی با شاخدار، تیغه نقره‌ای را روغن بزن.',
    elv: 'Aegol vinya o nen — carmegil celeb ar rîf.',
    orc: 'FRESH BOG-HERB FROM DA CREEK! GREASE YER MOON-CHOPPA FER DA HORNED BEAST!',
  },
  ZORYANA_VICTORY: {
    en: 'The village breathes tonight, Vedun. Yet dark currents still stir beneath the flooded barrow.',
    ru: 'Село перевело дух, ведун. Но под затопленным курганом всё ещё шевелится чёрная Навь.',
    uk: 'Село перевело подих, відуне. Та під затопленим курганом досі ворушиться чорна Нава.',
    pl: 'Wieś odetchnęła tej nocy, Wiedźminie. Lecz pod zalanym kurhanem wciąż budzi się mroczna Naw.',
    fr: 'Le village respire ce soir, Vedun. Mais des courants noirs s’agitent encore sous le tumulus inondé.',
    de: 'Das Dorf atmet heute Nacht auf, Wedun. Doch unter dem überfluteten Hügelgrab regen sich noch finstere Strömungen.',
    es: 'La aldea respira esta noche, Vedun. Pero oscuras corrientes aún se agitan bajo el túmulo inundado.',
    pt: 'A aldeia respira esta noite, Vedun. Mas correntes sombrias ainda se agitam sob o túmulo alagado.',
    it: 'Il villaggio respira stanotte, Vedun. Ma correnti oscure ribollono ancora sotto il tumulo sommerso.',
    zh: '今夜村子终于喘了口气，巫猎者。但水淹古冢之下，暗流仍在涌动。',
    ja: '今夜、村は息を吹き返したぞ、ヴェドゥン。だが水没した古墳の下では今も暗いナヴィが蠢いている。',
    vi: 'Đêm nay dân làng đã dễ thở hơn rồi, Vedun. Nhưng dòng chảy hắc ám vẫn cuộn xoáy dưới gò mộ ngập nước.',
    ar: 'القرية تتنفس الليلة يا فيدون، لكن تيارات مظلمة لا تزال تمور تحت التلّ المغموّر.',
    fa: 'امشب روستا نفس راحتی کشید، ودون؛ اما جریان‌های تاریک هنوز زیر گورپشته غرق‌شده می‌جوشند.',
    elv: 'I-nost súla sí fuin, Istari. Dan dûath míra nu i-haudh nîn.',
    orc: 'VILLAGE BREATHES TONIGHT, HUNTER! STILL SOMETHIN’ NASTY WIGGLIN’ UNDER DA FLOODED MOUND!',
  },
  ZORYANA_VICTORY_BANISHED: {
    en: 'The Leshy fell, yet the Zbruch stones weep cold ash since you severed the shrine Echo. Take herbs before the night pack wakes.',
    ru: 'Леший пал, но камни Збруча плачут холодным пеплом с тех пор, как ты изгнал духа. Возьми трав перед ночной охотой.',
    uk: 'Лісовик упав, та камені Збруча плачуть холодним попелом відколи ти вигнав духа. Візьми трав перед нічним полюванням.',
    pl: 'Leszy padł, lecz kamienie Zbrucza płaczą zimnym popiołem, odkąd rozciąłeś echo kapliczki. Weź zioła przed nocnym łowem.',
    fr: 'Le Lechy est tombé, mais les pierres de Zbroutch pleurent une cendre froide depuis que tu as banni l’Écho. Prends des herbes.',
    de: 'Der Leszy fiel, doch die Sbrutsch-Steine weinen kalte Asche, seit du das Schrein-Echo verbanntest. Nimm Kräuter mit.',
    es: 'El Leshy cayó, pero las piedras de Zbruch lloran ceniza fría desde que desterraste al Eco. Toma hierbas antes de la caza.',
    pt: 'O Leshy caiu, mas as pedras de Zbruch choram cinzas frias desde que baniu o Eco. Leve ervas antes da caçada noturna.',
    it: 'Il Leshy è caduto, ma le pietre di Zbruch piangono cenere fredda da quando hai spezzato l’Eco. Prendi delle erbe.',
    zh: '林精倒下了，但自从你驱散神龛回响后，兹布鲁奇石碑便泣落寒灰。夜猎前带些草药吧。',
    ja: 'レーシィは倒れたが、聖域の残響を断ち切って以来、ズブルチの石は冷たい灰を泣いている。夜の狩りの前に薬草を持て。',
    vi: 'Leshy đã gục ngã, nhưng bia đá Zbruch vẫn nhỏ lệ tro tàn từ khi ngươi trảm Vọng Hồn. Hãy mang theo thảo mộc trước đêm săn.',
    ar: 'سقط ليشي، لكن أحجار زبروتش تبكي رماداً بارداً منذ بدّدت صدى المزار. خذ أعشاباً قبل صيد الليل.',
    fa: 'لشی افتاد، اما از وقتی پژواک معبد را راندی، سنگ‌های زبروچ خاکستر سرد می‌گریند. پیش از شکار شب گیاه بردار.',
    elv: 'Taur-Hîr danned, dan gond Zbruch nínathar lith ring. Mabo olva.',
    orc: 'TREE-BOSS DEAD, BUT ZBRUCH STONES CRY COLD ASH SINCE YA CHOPPED DA GHOST! TAKE HERBS!',
  },
  ZORYANA_VICTORY_SISTER: {
    en: 'She fought to hold back the barrow flood so the village lived. Her silver ribbon rests peacefully by the steps now.',
    ru: 'Она сдерживала паводок Нави, чтобы село выжило. Теперь её серебряная лента покоится у ступеней кургана.',
    uk: 'Вона стримувала повінь Наві, щоб село вижило. Тепер її срібна стрічка спочиває біля сходів кургану.',
    pl: 'Walczyła, by powstrzymać powódź kurhanu, aby wieś przeżyła. Jej srebrna wstążka spoczywa teraz spokojnie na schodach.',
    fr: 'Elle a contenu le déluge du tumulus pour sauver le village. Son ruban d’argent repose en paix sur les marches.',
    de: 'Sie hielt die Flut des Hügelgrabs zurück, damit das Dorf lebte. Ihr silbernes Band ruht nun friedlich an den Stufen.',
    es: 'Luchó por contener el diluvio del túmulo para salvar la aldea. Su cinta plateada descansa en paz junto a los escalones.',
    pt: 'Ela lutou para conter a enchente do túmulo e salvar a aldeia. Sua fita de prata descansa em paz nos degraus.',
    it: 'Lottò per frenare l’inondazione del tumulo e salvare il villaggio. Il suo nastro d’argento riposa in pace sui gradini.',
    zh: '她曾奋力挡住古冢的洪水以保全村庄。如今她的银丝带正安息在石阶旁。',
    ja: '彼女は村を救うため古墳の洪水を押し留めて戦ったのだ。銀のリボンは今、石段の傍らに安らかに眠る。',
    vi: 'Nàng đã chiến đấu ngăn dòng lũ gò mộ để bảo vệ ngôi làng. Dải ruy-băng bạc của nàng giờ yên nghỉ bên bậc thềm.',
    ar: 'قاتلت لصد طوفان التلّ كي تحيا القرية. شريطها الفضي يستريح بسلام عند الدرجات الآن.',
    fa: 'او برای مهار سیل گورپشته جنگید تا روستا زنده بماند. روبان نقره‌ای‌اش اکنون کنار پله‌ها آرام گرفته است.',
    elv: 'Dannen auth-duin an cuil i-nost. Rîf celeb lîn sídha mi phend.',
    orc: 'SHE FOUGHT BACK DA FLOOD SO DA VILLAGE LIVED! HER SILVER RIBBON RESTS ON DA STEPS NOW.',
  },
  MIROSLAV_HIRE: {
    en: 'Stray wolf or ancient demon—clear the northern mire and silver sits on my table. Do not dig where you are not paid.',
    ru: 'Волк ли, нечисть древняя — очисти северную топь, и серебро ляжет на стол. Не суй нос туда, за что не платят.',
    uk: 'Вовк чи нечисть давня — очисть північні мочарі, і срібло ляже на стіл. Не пхай носа туди, за що не платять.',
    pl: 'Czy to wilk, czy pradawna zmora — oczyść północne bagno, a srebro trafi na stół. Nie grzeb tam, za co ci nie płacą.',
    fr: 'Loup errant ou démon ancien — nettoie le marais nord et l’argent t’attendra sur ma table. Ne fouille pas sans salaire.',
    de: 'Streuner oder Uraltdämon — säubere das Nordmoor und Silber liegt bereit. Schnüffle nicht, wo man dich nicht bezahlt.',
    es: 'Lobo o demonio antiguo — limpia el pantano norte y habrá plata en mi mesa. No husmees donde no te pagan.',
    pt: 'Lobo ou demônio antigo — limpe o pântano norte e haverá prata na minha mesa. Não cave onde não é pago.',
    it: 'Lupo o demone antico — ripulisci la palude a nord e l’argento sarà tuo. Non ficcare il naso altrove.',
    zh: '不管是野狼还是古妖——清理北方沼泽，银币就摆在桌上。没付钱的地方别乱打听。',
    ja: '迷い狼だろうが古の魔物だろうが――北の沼を浄化すれば銀貨は払う。頼まれてもおらぬ事に首を突っ込むな。',
    vi: 'Dù là sói hoang hay cổ ma — dọn sạch đầm bắc thì bạc sẽ đặt lên bàn. Đừng chõ mũi vào chuyện không được thuê.',
    ar: 'ذئباً شاردًا أم شيطاناً عتيقاً — طهّر المستنقع الشمالي والفضة على طاولتي. لا تنبش فيما لا أجر عليه.',
    fa: 'گرگ سرگردان یا اهریمن کهن — باتلاق شمالی را پاک کن تا نقره روی میزم باشد. جایی که مزدش را نگرفتی سرک نکش.',
    elv: 'Draug hûn egor raug iaur — letho rhovan forod ar celeb síla.',
    orc: 'WOLF OR TREE-DEMON — KRUMP DA NORTH BOG AN’ SHINY SILVER IS YERS! DON’T SNIFF WHERE YA AIN’T PAID!',
  },
  MIROSLAV_HIRE_DEBT: {
    en: 'You wear the same wolf-crest as the huntsman who vanished north... Slay the horned beast first, then we settle every coin.',
    ru: 'На тебе та же волчья печать, что была у пропавшего охотника... Сперва сруби рогатую тварь, а потом сочтёмся до гроша.',
    uk: 'На тобі та сама вовча печать, що була у зниклого мисливця... Спершу зрубай рогату тварюку, а потім розрахуємось.',
    pl: 'Nosisz ten sam wilczy znak co łowca zaginiony na północy... Najpierw zetnij rogatą bestię, potem spłacimy każdy grosz.',
    fr: 'Tu portes le même blason de loup que le chasseur disparu au nord... Tue d’abord la bête cornue, nous solderons chaque pièce ensuite.',
    de: 'Du trägst dasselbe Wolfszeichen wie der vermisste Jäger... Erschlage erst das Gehörnte, dann zahlen wir jede Münze.',
    es: 'Llevas el mismo blasón de lobo que el cazador desaparecido al norte... Mata primero a la bestia cornuda y saldaremos cada moneda.',
    pt: 'Você usa o mesmo brasão de lobo do caçador que sumiu no norte... Mate a fera de chifres primeiro e acertaremos tudo.',
    it: 'Porti lo stesso stemma del lupo del cacciatore scomparso a nord... Abbatti prima la bestia cornuta, poi salderemo ogni debito.',
    zh: '你戴着和北去失踪的猎魔人一样的狼徽……先斩了那长角妖兽，咱们再一文不差地清算。',
    ja: '北で消えた狩人と同じ狼の紋章を付けているな……。まずは角ある魔物を討て、そうすれば一文残らず精算しよう。',
    vi: 'Ngươi mang cùng huy hiệu sói với gã thợ săn mất tích ở phương bắc... Hãy giết con quái có sừng trước, rồi ta sẽ tính sòng phẳng từng xu.',
    ar: 'تحمل شعار الذئب ذاته الذي كان للصياد المفقود شمالاً... اقتل الوحش ذا القرون أولاً، ثم نسوّي كل قطعة فضة.',
    fa: 'همان نشان گرگ شکارچی گمشده را داری... اول هیولای شاخدار را بکش، بعد تمام سکه‌ها را تسویه می‌کنیم.',
    elv: 'Colathog i-barad draug... Dago i-raug ras-caron, ede nóta.',
    orc: 'SAME WOLF-BADGE AS DA DEAD HUNTER! CHOP DA HORNED BOSS FIRST, DEN WE COUNT EVERY TEEF!',
  },
  MIROSLAV_SENDS_NORTH: {
    en: 'The Upyr pack gathers past the Zbruch idol. Slay the Ancient Leshy and the mire is yours.',
    ru: 'Стая упырей сбилась за идолом Збруча. Убей Древнего Лешего — и получишь награду.',
    uk: 'Зграя упирів зібралася за ідолом Збруча. Убий Прадавнього Лісовика — і дістанеш нагороду.',
    pl: 'Wataha upiorów gromadzi się za posągiem Zbrucza. Zabij Pradawnego Leszego, a bór będzie twój.',
    fr: 'La meute d’upyrs se rassemble au-delà de Zbroutch. Tue l’Ancien Lechy et la prime est à toi.',
    de: 'Das Upyr-Rudel sammelt sich hinter dem Sbrutsch-Idol. Erlege den Uralten Leszy.',
    es: 'La manada de upyrs acecha tras el ídolo de Zbruch. Mata al Antiguo Leshy y el pantano será tuyo.',
    pt: 'A matilha de upyrs ronda além do ídolo de Zbruch. Mate o Leshy Ancião e a recompensa é sua.',
    it: 'Il branco di upyr si raduna oltre l’idolo di Zbruch. Uccidi l’Antico Leshy e la palude è tua.',
    zh: '吸血尸妖群正聚集在兹布鲁奇神像后方。斩杀太古林精，赏金归你。',
    ja: 'ズブルチ像の奥にウプィリの群れが集っている。古のレーシィを討てば褒美はお前のものだ。',
    vi: 'Bầy Upyr đang tụ tập qua tượng thần Zbruch. Hạ Cổ Thần Leshy và đầm lầy thuộc về ngươi.',
    ar: 'قطيع الأوبير يتجمع خلف صنم زبروتش. اقتل ليشي القديم وستنال الجائزة.',
    fa: 'گله اوپیرها پشت بت زبروچ جمع شده. لشی باستانی را بکش تا جایزه از آن تو شود.',
    elv: 'Hûn-sereg gannar puin Zbruch. Dago Taur-Hîr.',
    orc: 'GHOUL-PACK WAITIN’ PAST ZBRUCH! KRUMP DA BIG TREE-BOSS!',
  },
  MIROSLAV_PAYS_ADVANCE: {
    en: 'Sharp tongue, Vedun. Forty silver up front—bring me the antlers by dawn.',
    ru: 'Остёр на язык, ведун. Сорок серебряных вперёд — к рассвету принеси рога твари.',
    uk: 'Гострий на язик, відуне. Сорок срібняків наперед — до світанку принеси роги потвори.',
    pl: 'Ostry język, Wiedźminie. Czterdzieści srebrników z góry — przynieś poroże o świcie.',
    fr: 'Langue acérée, Vedun. Quarante pièces d’argent d’avance — rapporte-moi les bois à l’aube.',
    de: 'Scharfe Zunge, Wedun. Vierzig Silber im Voraus — bring mir das Geweih bis zum Morgengrauen.',
    es: 'Lengua afilada, Vedun. Cuarenta de plata por adelantado — tráeme la cornamenta al alba.',
    pt: 'Língua afiada, Vedun. Quarenta pratas adiantadas — traga os chifres ao amanhecer.',
    it: 'Lingua tagliente, Vedun. Quaranta d’argento in anticipo — portami le corna all’alba.',
    zh: '嘴挺利索，巫猎者。先付四十枚银币——天亮前把鹿角带回来。',
    ja: '口の回る男だ。銀貨四十枚を前払いしよう――夜明けまでに角を持ち帰れ。',
    vi: 'Mồm mép sắc bén đấy, Vedun. Bốn mươi đồng bạc ứng trước — hãy mang cặp sừng về trước bình minh.',
    ar: 'لسانك حاد يا فيدون. أربعون فضة مقدماً — أحضر لي القرون عند الفجر.',
    fa: 'زبان تندی داری، ودون. چهل نقره پیش‌پرداخت — تا سپیده‌دم شاخ‌ها را بیاور.',
    elv: 'Lam maeg, Istari. Canad celeb sí — tolo i-rîf min auru.',
    orc: 'SHARP TONGUE! FORTY SHINY TEEF UP FRONT — BRING HORNS BY MORN!',
  },
  MIROSLAV_GUILTY: {
    en: 'So your cursed eyes saw the oath-stone... We were starving! One pact kept winter out of our huts!',
    ru: 'Значит, твои проклятые глаза увидели камень клятвы... Мы голодали! Один обет спас избы от зимы!',
    uk: 'Отже, твої прокляті очі побачили камінь клятви... Ми голодували! Один обіт врятував хати від зими!',
    pl: 'Więc twe przeklęte oczy dostrzegły kamień przysięgi... Głodowaliśmy! Jeden pakt ocalił chaty przed zimą!',
    fr: 'Tes yeux maudits ont donc vu la pierre du serment... Nous mourions de faim ! Un pacte a sauvé nos chaumières de l’hiver !',
    de: 'Deine verfluchten Augen sahen also den Schwurstein... Wir hungerten! Ein Pakt hielt den Winter von unseren Hütten fern!',
    es: 'Así que tus ojos malditos vieron la piedra del pacto... ¡Moríamos de hambre! ¡Un juramento salvó nuestras chozas del invierno!',
    pt: 'Então seus olhos viram a pedra do juramento... Estávamos famintos! Um pacto manteve o inverno longe das cabanas!',
    it: 'Così i tuoi occhi maledetti hanno visto la pietra del giuramento... Morivamo di fame! Un patto salvò le capanne dall’inverno!',
    zh: '所以你那双诅咒的眼睛看到誓言碑了……当年我们快饿死了！一个契约才让寒冬绕开了村屋！',
    ja: 'その呪われた目で誓いの石を見たのだな……我らは飢えていた！あの契り一つで冬を凌いだのだ！',
    vi: 'Vậy đôi mắt nguyền rủa của ngươi đã thấy bia thề... Chúng ta đã chết đói! Một khế ước đã giữ mùa đông khỏi mái nhà!',
    ar: 'إذن عيناك الملعونتان رأتا حجر العهد... كنا نتضور جوعاً! عهد واحد أنقذ أكواخنا من الشتاء!',
    fa: 'پس چشم‌های نفرین‌شده‌ات سنگ پیمان را دید... گرسنه بودیم! یک پیمان زمستان را از کلبه‌ها دور نگه داشت!',
    elv: 'Hên lîn cennir gond-gweth... Maitham! Min gweth berias i-coar.',
    orc: 'YA SAW DA OATH-STONE... WE WAS STARVIN’! ONE DEAL KEPT WINTER OUT DA HUTS!',
  },
  MIROSLAV_GUILTY_ALLIED: {
    en: 'The Zbruch spirit spoke to you?! Hearthfire will burn us both unless that horned demon falls tonight!',
    ru: 'Дух Збруча открылся тебе?! Пламя предков пожжёт нас обоих, если рогатый зверь не падёт сегодня!',
    uk: 'Дух Збруча відкрився тобі?! Полум’я предків спалить нас обох, якщо рогатий звір не впаде сьогодні!',
    pl: 'Duch Zbrucza przemówił do ciebie?! Ogień przodków spali nas obu, jeśli rogata bestia dziś nie padnie!',
    fr: 'L’esprit de Zbroutch t’a parlé ?! Le feu des ancêtres nous consumera si la bête cornue ne tombe pas cette nuit !',
    de: 'Der Sbrutsch-Geist sprach zu dir?! Das Herdfeuer verbrennt uns beide, wenn das Gehörnte heute nicht fällt!',
    es: '¿El espíritu de Zbruch te habló? ¡El fuego del hogar nos quemará a ambos si la bestia no cae esta noche!',
    pt: 'O espírito de Zbruch falou com você?! O fogo ancestral queimará nós dois se a fera não cair esta noite!',
    it: 'Lo spirito di Zbruch ti ha parlato?! Il fuoco del focolare ci brucerà se la bestia non cade stanotte!',
    zh: '兹布鲁奇神灵对你开口了？！若今晚不斩了那长角妖魔，先祖之火会把我们俩烧成灰！',
    ja: 'ズブルチの霊がお前に語ったのか！？今夜中に角の魔物を倒さねば、祖先の炎が我ら双方を焼き尽くす！',
    vi: 'Linh hồn Zbruch đã nói với ngươi sao?! Lửa tổ tiên sẽ thiêu rụi cả hai nếu con quái có sừng không ngã xuống đêm nay!',
    ar: 'روح زبروتش كلّمك؟! نار الأجداد ستحرقنا كلينا إن لم يسقط ذو القرون الليلة!',
    fa: 'روح زبروچ با تو سخن گفت؟! آتش نیاکان هر دوی ما را می‌سوزاند مگر اینکه هیولای شاخدار امشب بیفتد!',
    elv: 'Fëa Zbruch bethas na ci?! Naur indor rína men ede raug dannar sí fuin!',
    orc: 'ZBRUCH GHOST TALKED TO YA?! ANCESTOR FIRE BURNS US BOTH IF HORNED BOSS STANDS!',
  },
  MIROSLAV_GUILTY_BANISHED: {
    en: 'You shattered the Zbruch Echo in cold silver... Good. No witness remains—now finish the Leshy and name your price!',
    ru: 'Ты рассёк тень Збруча холодным серебром... Что ж, свидетелей нет — добей Лешего и назови цену!',
    uk: 'Ти розсік тінь Збруча холодним сріблом... Добре, свідків немає — добий Лісовика й назви ціну!',
    pl: 'Rozciąłeś Echo Zbrucza zimnym srebrem... Dobrze. Nie ma świadków — dobij Leszego i podaj cenę!',
    fr: 'Tu as brisé l’Écho de Zbroutch d’un argent glacé... Bien. Plus de témoin — achève le Lechy et fixe ton prix !',
    de: 'Du hast das Sbrutsch-Echo mit kaltem Silber zerschlagen... Gut. Kein Zeuge bleibt — vernichte den Leszy und nenne deinen Preis!',
    es: 'Destruiste el Eco de Zbruch con plata fría... Bien. No quedan testigos — acaba con el Leshy y pon tu precio.',
    pt: 'Despedaçou o Eco de Zbruch com prata fria... Ótimo. Sem testemunhas — acabe com o Leshy e diga seu preço!',
    it: 'Hai spezzato l’Eco di Zbruch con freddo argento... Bene. Nessun testimone — finisci il Leshy e fai il tuo prezzo!',
    zh: '你用冰冷的银刃劈碎了兹布鲁奇残影……很好。没了目击者——去解决林精，开个价吧！',
    ja: '冷たい銀でズブルチの残響を砕いたか……上出来だ。証人は消えた――レーシィを仕留めて値を言え！',
    vi: 'Ngươi đã chém nát Vọng Hồn Zbruch bằng lưỡi bạc lạnh... Tốt. Không còn nhân chứng — giết Leshy đi rồi ra giá!',
    ar: 'حطّمت صدى زبروتش بفضة باردة... حسناً، لم يبقَ شاهد — أجهز على ليشي وحدد سعرك!',
    fa: 'پژواک زبروچ را با نقره سرد شکستی... خوب است. شاهدی نماند — لشی را تمام کن و قیمتت را بگو!',
    elv: 'Harthol Fëa Zbruch na celeb ring... Mae. Ú-tirn — dago Taur-Hîr ar betho mir!',
    orc: 'YA SMASHED DA ZBRUCH GHOST WITH COLD SILVER! NO WITNESS LEFT — KRUMP LESHY AN’ NAME YER PRICE!',
  },
  MIROSLAV_BARGAIN: {
    en: 'Ninety silver, and you break the Leshy’s heart without burning my name. Deal?',
    ru: 'Девяносто серебряных — ты рубишь Лешего и молчишь о моём имени. По рукам?',
    uk: 'Дев’яносто срібняків — ти рубаєш Лісовика й мовчиш про моє ім’я. Згода?',
    pl: 'Dziewięćdziesiąt srebrników, a wycinasz serce Leszego bez szargania mego imienia. Zgoda?',
    fr: 'Quatre-vingt-dix pièces d’argent, et tu brises le cœur du Lechy sans salir mon nom. Marché conclu ?',
    de: 'Neunzig Silber, und du brichst des Leszys Herz, ohne meinen Namen zu nennen. Abgemacht?',
    es: 'Noventa de plata, y rompes el corazón del Leshy sin manchar mi nombre. ¿Trato hecho?',
    pt: 'Noventa pratas, e você parte o coração do Leshy sem sujar meu nome. Fechado?',
    it: 'Novanta d’argento, e spezzi il cuore del Leshy senza fare il mio nome. Affare fatto?',
    zh: '九十枚银币，你去斩断林精之心，别抖出我的名字。成交？',
    ja: '銀貨九十枚だ。俺の名を伏せたままレーシィの心臓を貫け。取引成立か？',
    vi: 'Chín mươi đồng bạc, ngươi phá nát tim Leshy và giữ kín tên ta. Thành giao chứ?',
    ar: 'تسعون فضة، وتحطم قلب ليشي دون المساس باسمي. اتفقنا؟',
    fa: 'نود سکه نقره، قلب لشی را بشکن و نام مرا فاش نکن. معامله؟',
    elv: 'Eneth celeb, ar dago ind Taur-Hîr ú-pedi eneth nîn. Gweth?',
    orc: 'NINETY SHINY TEEF AN’ YA DON’T BLAB MY NAME! DEAL?',
  },
  MIROSLAV_CURSED: {
    en: 'May Nav drag you under then! The Leshy will tear iron and silver alike!',
    ru: 'Тогда пусть Навь заберёт и тебя! Леший разорвёт и сталь, и серебро!',
    uk: 'Тоді нехай Нава забере й тебе! Лісовик розірве і сталь, і срібло!',
    pl: 'Niech więc Naw wciągnie i ciebie! Leszy rozerwie zarówno stal, jak i srebro!',
    fr: 'Que Nav t’emporte alors ! Le Lechy déchirera le fer comme l’argent !',
    de: 'Dann möge dich die Naw hinabziehen! Der Leszy zerreißt Eisen wie Silber!',
    es: '¡Que Nav te arrastre entonces! ¡El Leshy despedazará hierro y plata por igual!',
    pt: 'Então que Nav o arraste! O Leshy rasgará ferro e prata igualmente!',
    it: 'Che Nav ti trascini giù allora! Il Leshy farà a pezzi ferro e argento!',
    zh: '那就让幽冥把你也拖入深渊吧！林精会把铁剑银刃一并撕碎！',
    ja: 'ならばナヴィに引きずり込まれるがいい！レーシィは鉄も銀も等しく引き裂くぞ！',
    vi: 'Vậy mặc xác Nav kéo ngươi xuống đáy! Leshy sẽ xé nát cả thép lẫn bạc!',
    ar: 'فلتسحبك ناف إلى الأسفل إذن! سيمزق ليشي الحديد والفضة معاً!',
    fa: 'پس بگذار ناو تو را هم پایین بکشد! لشی آهن و نقره را با هم تکه پاره خواهد کرد!',
    elv: 'Nai Morgul dadhra ci! Taur-Hîr nasta ang ar celeb!',
    orc: 'DEN LET DARK-BOG SWALLOW YA! LESHY RIPS IRON AN’ MOON-CHOPPA BOTH!',
  },
  MIROSLAV_ENDLESS: {
    en: 'The Leshy fell, yet fresh Nav packs roam every dusk and midnight. Every trophy pays heavy silver.',
    ru: 'Леший пал, но каждую ночь Навь гонит новые стаи. За каждый трофей волость платит серебром.',
    uk: 'Лісовик упав, та щоночі Нава жене нові зграї. За кожен трофей волость платить сріблом.',
    pl: 'Leszy padł, lecz każdego zmierzchu Naw wypuszcza nowe watahy. Za każde trofeum płacimy hojnym srebrem.',
    fr: 'Le Lechy est tombé, mais des meutes de Nav rôdent chaque nuit. Chaque trophée vaut son pesant d’argent.',
    de: 'Der Leszy fiel, doch jede Nacht streifen neue Rudel umher. Jede Trophäe bringt schweres Silber.',
    es: 'El Leshy cayó, pero nuevas manadas merodean cada noche. Cada trofeo paga abundante plata.',
    pt: 'O Leshy caiu, mas novas matilhas vagam toda noite. Cada troféu rende muita prata.',
    it: 'Il Leshy è caduto, ma nuovi branchi vagano ogni notte. Ogni trofeo frutta argento sonante.',
    zh: '林精虽灭，每逢黄昏与子夜仍有幽冥兽群游荡。每份战利品都赏重银。',
    ja: 'レーシィは倒れたが、黄昏と深夜ごとに新たな群れが徘徊する。戦利品一つごとに重い銀貨を払おう。',
    vi: 'Leshy đã gục, nhưng bầy thú Nav mới vẫn rình rập mỗi hoàng hôn và nửa đêm. Mỗi chiến tích đều được trả hậu hĩnh.',
    ar: 'سقط ليشي، لكن قطعان ناف الجديدة تجوب كل غسق ومنتصف ليل. كل غنيمة تدفع فضة وفيرة.',
    fa: 'لشی افتاد، اما گله‌های تازه‌نفس ناو هر غروب و نیمه‌شب پرسه می‌زنند. هر غنیمت نقره سنگینی دارد.',
    elv: 'Taur-Hîr danned, dan hûn vinya Morgul sílar il-fuin. Il-aglar pân celeb.',
    orc: 'LESHY KRUMPED, BUT NEW PACKS PROWL EVERY NIGHT! EVERY SKULL PAYS HEAVY SHINIES!',
  },
  MIROSLAV_ENDLESS_CURSED: {
    en: 'Ever since you cut down the Zbruch spirit, midnight packs howl louder. Bring me trophies and I will empty the chest.',
    ru: 'С тех пор как ты изгнал духа Збруча, полночные стаи воют громче. Неси трофеи — отсыплю серебра из казны.',
    uk: 'Відколи ти вигнав духа Збруча, опівнічні зграї виють гучніше. Неси трофеї — відсиплю срібла зі скарбниці.',
    pl: 'Odkąd ściąłeś ducha Zbrucza, północne watahy wyją głośniej. Przynnoś trofea, a opróżnię skrzynię.',
    fr: 'Depuis que tu as tranché l’esprit de Zbroutch, les meutes hurlent plus fort. Apporte des trophées, je viderai le coffre.',
    de: 'Seit du den Sbrutsch-Geist erschlugst, heulen die Mitternachtsrudel lauter. Bring Trophäen, und ich leere die Truhe.',
    es: 'Desde que abatiste al espíritu de Zbruch, las manadas aúllan más fuerte. Trae trofeos y vaciaré el cofre.',
    pt: 'Desde que cortou o espírito de Zbruch, as matilhas uivam mais alto. Traga troféus e esvaziarei o baú.',
    it: 'Da quando hai reciso lo spirito di Zbruch, i branchi ululano più forte. Porta trofei e svuoterò lo scrigno.',
    zh: '自从你斩断了兹布鲁奇神灵，午夜狼嚎愈发响亮。带来战利品，我倾囊相酬。',
    ja: 'ズブルチの霊を斬り捨ててから、真夜中の遠吠えが一層激しい。戦利品を持って来い、金庫を空にして払おう。',
    vi: 'Từ khi ngươi trảm linh hồn Zbruch, tiếng hú nửa đêm càng dữ dội. Mang chiến tích về đây, ta sẽ dốc cạn rương bạc.',
    ar: 'منذ قطعت روح زبروتش، تعوي قطعان منتصف الليل بصخب أكبر. أحضر الغنائم وسأفرغ الصندوق.',
    fa: 'از وقتی روح زبروچ را بریدی، گله‌های نیمه‌شب بلندتر زوزه می‌کشند. غنیمت بیاور تا صندوق را خالی کنم.',
    elv: 'O dîn Fëa Zbruch, hûn-fuin rammar palan. Tolo aglar ar natha i-thîn.',
    orc: 'SINCE YA KILLED DA GHOST, MIDNIGHT PACKS HOWL LOUDER! BRING SKULLZ AN’ DRAIN DA CHEST!',
  },
  MIROSLAV_ENDLESS_DEBT: {
    en: 'Every debt is paid in full, Vedun—yet fresh packs crawl from the marsh each midnight. Bring trophies for heavy coin.',
    ru: 'Весь долг уплачен сполна, ведун — но в полночь из топи ползут новые стаи. За каждый трофей плачу звонким серебром.',
    uk: 'Увесь борг сплачено сповна, відуне — та опівночі з багна лізуть нові зграї. За кожен трофей плачу дзвінким сріблом.',
    pl: 'Każdy dług spłacony co do grosza, Wiedźminie — lecz o północy z bagien pełzną nowe stada. Płacę ciężkim srebrem za trofea.',
    fr: 'Chaque dette est soldée, Vedun — pourtant de nouvelles meutes rampent hors du marais chaque minuit. Chaque trophée paie gros.',
    de: 'Jede Schuld ist beglichen, Wedun — doch jede Mitternacht kriechen neue Rudel aus dem Moor. Bring Trophäen für schweres Silber.',
    es: 'Cada deuda queda saldada, Vedun, pero nuevas manadas salen del pantano cada medianoche. Trae trofeos por buena plata.',
    pt: 'Cada dívida foi quitada, Vedun — mas novas matilhas saem do pântano toda meia-noite. Traga troféus por bom dinheiro.',
    it: 'Ogni debito è saldato, Vedun, ma nuovi branchi strisciano dalla palude ogni mezzanotte. Porta trofei per argento pesante.',
    zh: '所有旧账已全数清偿，巫猎者——但每到午夜沼泽仍会爬出新兽群。拿战利品来换重银吧。',
    ja: '借りはすべて返したぞ、ヴェドゥン――だが毎晩、沼から新たな群れが這い出す。戦利品には重い銀貨を払おう。',
    vi: 'Mọi món nợ đã trả đủ, Vedun — nhưng nửa đêm nào đầm lầy cũng bò ra bầy mới. Đem chiến tích đổi bạc nặng tay.',
    ar: 'تم سداد كل دين بالكامل يا فيدون — لكن قطعاناً جديدة تزحف من المستنقع كل منتصف ليل. أحضر الغنائم مقابل فضة وفيرة.',
    fa: 'همه بدهی‌ها تمام و کمال پرداخت شد، ودون — اما هر نیمه‌شب گله‌های تازه از باتلاق بیرون می‌خزند. غنیمت بیاور و سکه سنگین بگیر.',
    elv: 'Il-lûth pant, Istari — dan hûn vinya tolthathar. Aglar pân mir.',
    orc: 'ALL DEBT PAID IN FULL, HUNTER — STILL NEW PACKS CRAWL OUT AT MIDNIGHT! BRING SKULLZ FER COINS!',
  },
  CHOICE_TURN_IN_TROPHY: {
    en: 'Trade 1 Trophy (+45 Silver, +1 Herb)',
    ru: 'Сдать 1 трофей (+45 серебра, +1 трава)',
    uk: 'Здати 1 трофей (+45 срібла, +1 трава)',
    pl: 'Oddaj 1 Trofeum (+45 Srebra, +1 Zioło)',
    fr: 'Échanger 1 Trophée (+45 Argent, +1 Herbe)',
    de: '1 Trophäe tauschen (+45 Silber, +1 Kraut)',
    es: 'Entregar 1 Trofeo (+45 Plata, +1 Hierba)',
    pt: 'Entregar 1 Troféu (+45 Prata, +1 Erva)',
    it: 'Scambia 1 Trofeo (+45 Argento, +1 Erba)',
    zh: '上交 1 份战利品（+45 银币，+1 草药）',
    ja: '戦利品1個を交換（+45 銀貨, +1 薬草）',
    vi: 'Đổi 1 Chiến tích (+45 Bạc, +1 Thảo mộc)',
    ar: 'تسليم 1 غنيمة (+45 فضة، +1 عشبة)',
    fa: 'تحویل ۱ غنیمت (+۴۵ نقره، +۱ گیاه)',
    elv: 'Anna 1 Aglar (+45 Celeb, +1 Olva)',
    orc: 'SWAP 1 SKULL (+45 SHINIES, +1 HERB)',
  },
  MIROSLAV_TROPHY_PAID: {
    en: 'Clean silver for monster bone—and a bundle of dried marsh herb from the cellar. Hunt well, Vedun.',
    ru: 'Чистое серебро за кость чудовища — и пучок сушёных трав из погреба. Удачной охоты, ведун.',
    uk: 'Чисте срібло за кістку потвори — і пучок сушених трав із льоху. Вдалого полювання, відуне.',
    pl: 'Czyste srebro za kość potwora — i wiązka suszonych ziół z piwnicy. Udanych łowów, Wiedźminie.',
    fr: 'De l’argent pur pour ces os — et un bouquet d’herbes sèches du cellier. Bonne chasse, Vedun.',
    de: 'Reines Silber für Bestienknochen — und getrocknete Moor-Kräuter aus dem Keller. Gute Jagd, Wedun.',
    es: 'Plata limpia por hueso de monstruo, y un manojo de hierbas secas de la bodega. Buena caza, Vedun.',
    pt: 'Prata limpa por osso de fera — e um maço de ervas secas da adega. Boa caçada, Vedun.',
    it: 'Argento puro per ossa di mostro e un fascio d’erbe secche dalla cantina. Buona caccia, Vedun.',
    zh: '干净的银币换魔物骨殖——外加地窖里一把风干沼泽草药。祝狩猎顺利，巫猎者。',
    ja: '魔物の骨に清浄な銀貨だ――地下室の干し薬草も添えよう。良き狩りを、ヴェドゥン。',
    vi: 'Bạc sạch đổi xương quái vật — kèm một bó thảo mộc khô từ hầm. Chúc đi săn thắng lợi, Vedun.',
    ar: 'فضة صافية مقابل عظم الوحش — وحزمة أعشاب مجففة من القبو. صيداً موفقاً يا فيدون.',
    fa: 'نقره خالص برای استخوان هیولا — و یک دسته گیاه خشک از سرداب. شکار پرخیر، ودون.',
    elv: 'Celeb puig an asc raug — ar olva parth. Fara mae, Istari.',
    orc: 'CLEAN TEEF FER MONSTER BONE — PLUS DRIED BOG-WEED! GOOD KRUMPIN’!',
  },
  CHOICE_ZORYANA_GIFT: {
    en: 'Offer 20 Silver for her brother’s medicine',
    ru: 'Отдать 20 серебра на лекарство брату',
    uk: 'Віддати 20 срібла на ліки братові',
    pl: 'Podaruj 20 Srebra na leki dla brata',
    fr: 'Offrir 20 Argent pour le remède de son frère',
    de: '20 Silber für Medizin ihres Bruders geben',
    es: 'Dar 20 de Plata para la medicina de su hermano',
    pt: 'Dar 20 de Prata para o remédio do irmão',
    it: 'Offri 20 d’Argento per la medicina del fratello',
    zh: '拿出 20 银币帮她弟弟买药',
    ja: '弟の薬代として銀貨20枚を渡す',
    vi: 'Tặng 20 Bạc mua thuốc cho em trai nàng',
    ar: 'تقديم 20 فضة لدواء أخيها',
    fa: 'پرداخت ۲۰ نقره برای داروی برادرش',
    elv: 'Anno 20 Celeb an nestad tôr dîn',
    orc: 'GIVE 20 SHINIES FER BROTHER’S MEDICINE',
  },
  CHOICE_ZORYANA_ASK_PACT: {
    en: 'Ask about the village’s curse',
    ru: 'Спросить о проклятии волости',
    uk: 'Запитати про прокляття волості',
    pl: 'Zapytaj o klątwę ciążącą na wsi',
    fr: 'Interroger sur la malédiction du village',
    de: 'Nach dem Fluch des Dorfes fragen',
    es: 'Preguntar por la maldición de la aldea',
    pt: 'Perguntar sobre a maldição da aldeia',
    it: 'Chiedi della maledizione del villaggio',
    zh: '打听村子诅咒的来龙去脉',
    ja: '村の呪いについて尋ねる',
    vi: 'Hỏi về lời nguyền của ngôi làng',
    ar: 'اسأل عن لعنة القرية',
    fa: 'درباره نفرین روستا بپرس',
    elv: 'Maetho i-rîn rhach i-nost',
    orc: 'ASK ABOUT DA VILLAGE CURSE',
  },
  CHOICE_ZORYANA_BREW: {
    en: 'Ask for marsh herbs',
    ru: 'Попросить болотных трав',
    uk: 'Попросити болотних трав',
    pl: 'Poproś o bagienne zioła',
    fr: 'Demander des herbes des marais',
    de: 'Um Sumpfkräuter bitten',
    es: 'Pedir hierbas del pantano',
    pt: 'Pedir ervas do pântano',
    it: 'Chiedi erbe di palude',
    zh: '索取沼泽草药',
    ja: '湿地の薬草を譲ってもらう',
    vi: 'Xin thêm thảo mộc đầm lầy',
    ar: 'اطلب أعشاب المستنقع',
    fa: 'درخواست گیاهان باتلاق',
    elv: 'Bado olva-nîn',
    orc: 'GRAB MORE BOG-HERBS',
  },
  CHOICE_MIROSLAV_ACCEPT: {
    en: 'Take the Leshy contract',
    ru: 'Взять заказ на Лешего',
    uk: 'Узяти замовлення на Лісовика',
    pl: 'Przyjmij zlecenie na Leszego',
    fr: 'Accepter le contrat sur le Lechy',
    de: 'Den Leszy-Auftrag annehmen',
    es: 'Aceptar el contrato del Leshy',
    pt: 'Aceitar o contrato do Leshy',
    it: 'Accetta il contratto sul Leshy',
    zh: '接下讨伐林精的委托',
    ja: 'レーシィ討伐の依頼を受ける',
    vi: 'Nhận khế ước săn Leshy',
    ar: 'قبول عقد صيد ليشي',
    fa: 'پذیرش قرارداد لشی',
    elv: 'Mabo gweth Taur-Hîr',
    orc: 'TAKE DA TREE-BOSS JOB',
  },
  CHOICE_MIROSLAV_HAGGLE: {
    en: 'Demand silver up front (+40 Silver)',
    ru: 'Потребовать задаток (+40 серебра)',
    uk: 'Вимагати завдаток (+40 срібла)',
    pl: 'Zażądaj zaliczki (+40 Srebra)',
    fr: 'Exiger une avance (+40 Argent)',
    de: 'Vorschuss fordern (+40 Silber)',
    es: 'Exigir plata por adelantado (+40 Plata)',
    pt: 'Exigir prata adiantada (+40 Prata)',
    it: 'Pretendi un anticipo (+40 Argento)',
    zh: '要求预付定金（+40 银币）',
    ja: '前払い金を要求する（+40 銀貨）',
    vi: 'Đòi tiền cọc trước (+40 Bạc)',
    ar: 'طلب فضة مقدماً (+40 فضة)',
    fa: 'درخواست پیش‌پرداخت (+۴۰ نقره)',
    elv: 'Bado celeb min-ú (+40 Celeb)',
    orc: 'DEMAND DEPOSIT (+40 SHINIES)',
  },
  CHOICE_SPARE_FOR_SILVER: {
    en: 'Keep his secret (+90 Silver)',
    ru: 'Скрыть сделку старосты (+90 серебра)',
    uk: 'Приховати угоду старости (+90 срібла)',
    pl: 'Zachowaj jego sekret (+90 Srebra)',
    fr: 'Garder son secret (+90 Argent)',
    de: 'Sein Geheimnis wahren (+90 Silber)',
    es: 'Guardar su secreto (+90 Plata)',
    pt: 'Guardar o segredo (+90 Prata)',
    it: 'Mantieni il segreto (+90 Argento)',
    zh: '替他保守秘密（+90 银币）',
    ja: '秘密を守る（+90 銀貨）',
    vi: 'Giữ bí mật cho lão (+90 Bạc)',
    ar: 'كتمان سره (+90 فضة)',
    fa: 'نگهداری راز او (+۹۰ نقره)',
    elv: 'Dolio thîn dîn (+90 Celeb)',
    orc: 'KEEP HIS SECRET (+90 SHINIES)',
  },
  CHOICE_BURN_PACT: {
    en: 'Condemn the blood oath (Shrine Power)',
    ru: 'Проклясть кровавый обет (Сила капища)',
    uk: 'Проклясти кривавий обіт (Сила капища)',
    pl: 'Potęp krwawy pakt (Moc Kapliczki)',
    fr: 'Condamner le pacte de sang (Pouvoir du Sanctuaire)',
    de: 'Den Blutpakt verdammen (Schreinmacht)',
    es: 'Condenar el pacto de sangre (Poder del Altar)',
    pt: 'Condenar o pacto de sangue (Poder do Altar)',
    it: 'Condanna il patto di sangue (Potere del Santuario)',
    zh: '斥责血腥誓约（神龛之力）',
    ja: '血の誓約を断罪する（聖域の力）',
    vi: 'Nguyền rủa lời thề máu (Sức mạnh Đền thờ)',
    ar: 'إدانة عهد الدم (قوة المزار)',
    fa: 'محکوم کردن پیمان خون (قدرت معبد)',
    elv: 'Gwanna gweth-sereg (Tûr Zbruch)',
    orc: 'CURSE DA BLOOD DEAL (SHRINE POWER)',
  },
  CHOICE_LEAVE: {
    en: 'Farewell',
    ru: 'Прощай',
    uk: 'Прощавай',
    pl: 'Żegnaj',
    fr: 'Adieu',
    de: 'Leb wohl',
    es: 'Adiós',
    pt: 'Adeus',
    it: 'Addio',
    zh: '告辞',
    ja: 'さらばだ',
    vi: 'Tạm biệt',
    ar: 'وداعاً',
    fa: 'بدرود',
    elv: 'Navaer',
    orc: 'LATER',
  },
  SHRINE_SPIRIT_GREET: {
    en: 'An ancient Nav Echo rises from the Zbruch stone: “Three totems feed the Leshy’s bark. Lend me a spark of silver or banish my grief?”',
    ru: 'Из збручского камня встаёт древний призрак Нави: «Три тотема питают кору Лешего. Поделишься искрой или изгонишь мою скорбь?»',
    uk: 'Зі збруцького каменя постає давній дух Наві: «Три тотеми живлять кору Лісовика. Поділишся іскрою чи виженеш мій смуток?»',
    pl: 'Z kamienia Zbrucza wyłania się pradawne Echo Nawi: „Trzy totemy karmią korę Leszego. Użyczysz mi iskry, czy wygnasz mój żal?”',
    fr: 'Un ancien Écho de Nav s’élève de Zbroutch : « Trois totems nourrissent l’écorce du Lechy. Prêtes-tu ta flamme ou bannis-tu mon chagrin ? »',
    de: 'Ein uraltes Naw-Echo erhebt sich vom Sbrutsch-Stein: „Drei Totems nähren die Rinde des Leszy. Teilst du Licht oder verbannst du mich?“',
    es: 'Un antiguo Eco de Nav surge de Zbruch: “Tres tótems nutren la corteza del Leshy. ¿Compartes tu chispa o destierras mi duelo?”',
    pt: 'Um antigo Eco de Nav ergue-se da pedra de Zbruch: “Três totens nutrem a casca do Leshy. Empresta sua chama ou bane minha dor?”',
    it: 'Un antico Eco di Nav sorge da Zbruch: “Tre totem nutrono la corteccia del Leshy. Condividi la fiamma o scacci il mio dolore?”',
    zh: '兹布鲁奇石碑中升起古老的幽冥回响：“三座图腾滋养着林精的树皮。借我一线银火，还是驱散我的悲恸？”',
    ja: 'ズブルチの石から古のナヴィの残響が立ち昇る。「三つのトーテムがレーシィの樹皮を養う。炉の光を分けるか、我が嘆きを祓うか？」',
    vi: 'Vọng Hồn Nav cổ xưa trỗi dậy từ đá Zbruch: “Ba vật tổ nuôi lớp vỏ Leshy. Ngươi chia sẻ ánh lửa hay xua tan nỗi sầu của ta?”',
    ar: 'ينهض صدى ناف عتيق من حجر زبروتش: «ثلاثة طواطم تغذي لحاء ليشي. أتمنحني شرارة نور أم تبدّد حزني؟»',
    fa: 'پژواک کهن ناو از سنگ زبروچ برمی‌خیزد: «سه توتم پوست لشی را تغذیه می‌کنند. اخگر روشنی می‌بخشی یا غمم را می‌رانی؟»',
    elv: 'Fëa Morgul orthon o gond Zbruch: «Nel tharad galad Taur-Hîr. Anno naur egor ranna?»',
    orc: 'OLD GHOST RISES FROM ZBRUCH ROCK: “THREE TOTEMS FEED TREE-BOSS BARK. SHARE FIRE OR SMASH ME?”',
  },
  SHRINE_SPIRIT_SISTER: {
    en: '“Her lantern burned steady beside these stones before she challenged the barrow root. Share your hearthlight or sever my sorrow?”',
    ru: '«Её фонарь ровно горел у этих камней, прежде чем она пошла к кургану. Разделишь свет очага или рассечёшь мою печаль?»',
    uk: '«Її ліхтар рівно горів біля цих каменів, перш ніж вона рушила до кургану. Розділиш світло вогнища чи розсічеш мій сум?»',
    pl: '„Jej latarnia płonęła przy tych kamieniach, nim ruszyła ku kurhanowi. Podzielisz ogień ogniska czy przetniesz mój smutek?”',
    fr: '« Sa lanterne brûlait près de ces pierres avant qu’elle n’affronte le tumulus. Partages-tu ta flamme ou tranches-tu ma peine ? »',
    de: '„Ihre Laterne brannte ruhig an diesen Steinen, ehe sie zum Hügelgrab schritt. Teilst du dein Herdfeuer oder tilgst du mich?“',
    es: '“Su farol ardía firme junto a estas piedras antes de desafiar el túmulo. ¿Compartes tu luz o cortas mi pesar?”',
    pt: '“Sua lanterna ardia firme junto a estas pedras antes de desafiar o túmulo. Compartilha sua luz ou corta minha tristeza?”',
    it: '“La sua lanterna ardeva salda presso queste pietre prima che sfidasse il tumulo. Condividi la luce o spezzi il mio dolore?”',
    zh: '“在挑战古冢树根之前，她的灯笼曾稳稳亮在这些石碑旁。愿分我炉火，还是斩断我的哀愁？”',
    ja: '「古墳の根に挑む前、彼女の提灯はこの石の傍らで静かに灯っていた。炉の光を分けるか、我が悲しみを断つか？」',
    vi: '“Đèn lồng của nàng từng cháy sáng bên những phiến đá này trước khi nàng tiến tới gò mộ. Ngươi sẻ chia ánh lửa hay cắt đứt nỗi đau của ta?”',
    ar: '«كان فانوسها يشتعل بثبات قرب هذه الأحجار قبل أن تتحدى التلّ. أتشاركني نورك أم تقطع حزني؟»',
    fa: '«فانوس او پیش از نبرد با ریشه گورپشته کنار این سنگ‌ها آرام می‌سوخت. نور اجاق را شریک می‌شوی یا اندوهم را می‌بری؟»',
    elv: '«Calmar dîn lachas sí nu mena haudh. Anno naur egor ranna nîr?»',
    orc: '“HER LANTERN BURNED BY DESE STONES AFORE SHE CHARGED DA MOUND! SHARE FIRE OR CHOP ME?”',
  },
  SHRINE_SPIRIT_DEBT: {
    en: '“Gold bought a false winter here; your comrade’s blade cracked at the altar. Accept ancestral ward or take cold coin?”',
    ru: '«Серебро купило ложную зиму; клинок твоего побратима треснул здесь. Примешь оберег предков или заберёшь звонкий металл?»',
    uk: '«Срібло купило фальшиву зиму; клинок твого побратима тріснув тут. Приймеш оберіг предків чи забереш дзвінкий метал?»',
    pl: '„Złoto kupiło tu fałszywą zimę; ostrze twego druha pękło przy ołtarzu. Przyjmiesz osłonę przodków czy zimne srebro?”',
    fr: '« L’or a acheté un faux hiver ici ; la lame de ton compagnon s’est brisée à l’autel. Prends-tu la garde ancestrale ou l’argent froid ? »',
    de: '„Gold erkaufte hier einen falschen Winter; die Klinge deines Gefährten barst am Altar. Nimmst du Ahnenschutz oder kaltes Silber?“',
    es: '“El oro compró un falso invierno aquí; la hoja de tu compañero se quebró en el altar. ¿Aceptas el amparo o la plata fría?”',
    pt: '“Ouro comprou um falso inverno aqui; a lâmina do seu irmão partiu-se no altar. Aceita a proteção ancestral ou a moeda fria?”',
    it: '“L’oro comprò un falso inverno qui; la lama del tuo compagno si spezzò all’altare. Accetti la guardia o l’argento freddo?”',
    zh: '“黄金曾在此买来虚假的暖冬；你同伴的剑便折断在祭坛边。是接受先祖护佑，还是拿走冰冷银币？”',
    ja: '「黄金が偽りの冬を買い、お前の盟友の剣は祭壇で砕けた。祖先の加護を受けるか、冷たい銀貨を取るか？」',
    vi: '“Vàng đã mua một mùa đông giả tạo tại đây; lưỡi kiếm đồng đội ngươi gãy nát nơi tế đàn. Nhận bùa hộ mệnh tổ tiên hay lấy bạc lạnh?”',
    ar: '«اشترى الذهب شتاءً زائفاً هنا؛ وانكسر نصل رفيقك عند المذبح. أتقبل حماية الأجداد أم تأخذ العملة الباردة؟»',
    fa: '«طلا اینجا زمستانی دروغین خرید؛ تیغه همرزمت پای محراب شکست. حفاظ نیاکان را می‌پذیری یا سکه سرد را؟»',
    elv: '«Malt mangas rhîw-thûl; megil meldir rached. Mabo thand indor egor celeb ring?»',
    orc: '“SHINIES BOUGHT FAKE WINTER HERE! YER MATE’S BLADE BROKE AT DIS ALTAR. TAKE GHOST-SHIELD OR COLD COINS?”',
  },
  CHOICE_SPIRIT_ALLY: {
    en: 'Share Hearthlight (Gain Shrine Ward & Calm Nav Mark)',
    ru: 'Разделить свет очага (Оберег Збруча и умиротворение Нави)',
    uk: 'Розділити світло вогнища (Оберіг Збруча й умиротворення Наві)',
    pl: 'Podziel światło ogniska (Osłona Zbrucza i spokój Nawi)',
    fr: 'Partager la flamme (Garde du Sanctuaire & apaiser Nav)',
    de: 'Herdfeuer teilen (Schreinschutz & Naw beruhigen)',
    es: 'Compartir luz del hogar (Amparo del Altar y calmar Nav)',
    pt: 'Compartilhar luz (Proteção do Altar e acalmar Nav)',
    it: 'Condividi luce (Guardia del Santuario & calma Nav)',
    zh: '分享炉火之光（获得神龛护盾并平息幽冥烙印）',
    ja: '炉の光を分かつ（聖域の加護＆ナヴィ鎮静）',
    vi: 'Chia sẻ ánh lửa (Nhận Hộ Thuẫn & Dịu Ấn Nav)',
    ar: 'مشاركة نور الموقد (درع المزار وتهدئة وسم ناف)',
    fa: 'شریک شدن نور اجاق (سپر معبد و آرامش داغ ناو)',
    elv: 'Anna calad naur (Thand Zbruch & súl Morgul)',
    orc: 'SHARE FIRE-GLOW (GHOST SHIELD & CALM BLOOD-BRAND)',
  },
  CHOICE_SPIRIT_BANISH: {
    en: 'Sever the Spirit by Silver (+55 Silver, Rising Nav Mark)',
    ru: 'Рассечь духа серебром (+55 серебра, гнев Нави)',
    uk: 'Розсікти духа сріблом (+55 срібла, гнів Наві)',
    pl: 'Rozetnij ducha srebrem (+55 Srebra, gniew Nawi)',
    fr: 'Trancher l’Esprit par l’argent (+55 Argent, courroux de Nav)',
    de: 'Geist mit Silber bannen (+55 Silber, Zorn der Naw)',
    es: 'Cortar al Espíritu con plata (+55 Plata, ira de Nav)',
    pt: 'Cortar o Espírito com prata (+55 Prata, fúria de Nav)',
    it: 'Recidi lo Spirito d’argento (+55 Argento, ira di Nav)',
    zh: '以银剑斩断幽灵（+55 银币，幽冥烙印加剧）',
    ja: '銀の刃で霊を断つ（+55 銀貨, ナヴィ上昇）',
    vi: 'Trảm hồn bằng bạc (+55 Bạc, Ấn Nav tăng)',
    ar: 'قطع الروح بالفضة (+55 فضة، غضب ناف)',
    fa: 'بریدن روح با نقره (+۵۵ نقره، خشم ناو)',
    elv: 'Rista fëa na celeb (+55 Celeb, rûth Morgul)',
    orc: 'CHOP DA GHOST WITH SILVER (+55 SHINIES, BLOOD-BRAND ANGRY)',
  },
  SHRINE_SPIRIT_ALLIED: {
    en: '“Then go with ancestral fire, Vedun. Shatter the northern totems and his bark will split like dry pine.”',
    ru: '«Ступай со светом предков, Ведун. Сокруши северные тотемы — и его кора треснет, как сухая сосна.»',
    uk: '«Іди зі світлом предків, Відуне. Знищ північні тотеми — і його кора трісне, мов суха сосна.»',
    pl: '„Idź więc z ogniem przodków, Wiedźminie. Rozbij północne totemy, a jego kora pęknie jak sucha sosna.”',
    fr: '« Va donc avec le feu des ancêtres, Vedun. Brise les totems au nord et son écorce fendra comme du pin sec. »',
    de: '„Geh mit dem Feuer der Ahnen, Wedun. Zerschmettere die Nordtotems, und seine Rinde splittert wie trockene Kiefer.“',
    es: '“Ve entonces con el fuego ancestral, Vedun. Destroza los tótems del norte y su corteza se partirá como pino seco.”',
    pt: '“Vá com o fogo ancestral, Vedun. Estilhace os totens do norte e a casca dele rachará como pinho seco.”',
    it: '“Va’ con il fuoco degli avi, Vedun. Frantuma i totem a nord e la sua corteccia si spaccherà come pino secco.”',
    zh: '“带着先祖之火前去吧，巫猎者。击碎北方的图腾，他的树皮便会如干松般崩裂。”',
    ja: '「祖先の火と共に行け、ヴェドゥン。北のトーテムを砕けば、奴の樹皮は乾いた松のように裂けるであろう。」',
    vi: '“Hãy tiến bước cùng ngọn lửa tổ tiên, Vedun. Phá nát các vật tổ phương bắc và lớp vỏ của hắn sẽ nứt toác như gỗ thông khô.”',
    ar: '«اذهب بنار الأجداد إذن يا فيدون. حطّم الطواطم الشمالية وسيتشقق لحاؤه كصنوبر يابس.»',
    fa: '«پس با آتش نیاکان برو، ودون. توتم‌های شمالی را درهم بشکن تا پوسته‌اش چون کاج خشک ترک بخورد.»',
    elv: '«Menno na naur indor, Istari. Raco tharad forod ar rîf dîn crissa.»',
    orc: '“GO WITH ANCESTOR FIRE! SMASH DA NORTH TOTEMS AN’ HIS BARK SPLITS LIKE DRY WOOD!”',
  },
  SHRINE_SPIRIT_BANISHED: {
    en: 'The Echo shatters into cold silver shards, whispering a curse upon your blood.',
    ru: 'Тень рассыпается звонкими осколками серебра, шепча проклятие твоей крови.',
    uk: 'Тінь розсипається дзвінкими уламками срібла, шепочучи прокляття на твою кров.',
    pl: 'Echo rozpada się w zimne srebrne odłamki, szepcząc klątwę na twoją krew.',
    fr: 'L’Écho éclate en froids tessons d’argent, murmurant une malédiction sur ton sang.',
    de: 'Das Echo zerspringt in kalte Silberscherben und flüstert einen Fluch über dein Blut.',
    es: 'El Eco se quiebra en fríos fragmentos de plata, susurrando una maldición sobre tu sangre.',
    pt: 'O Eco se estilhaça em frios fragmentos de prata, sussurrando uma maldição sobre seu sangue.',
    it: 'L’Eco si infrange in freddi frammenti d’argento, sussurrando una maledizione sul tuo sangue.',
    zh: '回响碎裂成冰冷的银片，低语着对你的血脉降下诅咒。',
    ja: '残響は冷たい銀の破片となって砕け散り、お前の血への呪いを囁いた。',
    vi: 'Vọng Hồn vỡ tan thành những mảnh bạc lạnh, thì thầm lời nguyền lên dòng máu ngươi.',
    ar: 'يتحطم الصدى إلى شظايا فضة باردة، هامساً بلعنة على دمك.',
    fa: 'پژواک به تکه‌های سرد نقره می‌شکند و نفرینی بر خون تو زمزمه می‌کند.',
    elv: 'I-Fëa crissa na celeb ring, lhossa rhach or sereg lîn.',
    orc: 'DA GHOST SHATTERS INTO SHINY SHARDS, SCREECHIN’ A CURSE ON YER BLOOD!',
  },
  LESHY_PARLEY_GREET: {
    en: 'Roots coil slowly without striking. The Ancient Leshy’s stag-skull tilts: “Your brand reeks of Zbruch ash, Vedun. Yield hearth-resonance or silver to pass the Flooded Barrow—or raise cold steel?”',
    ru: 'Корни медленно сплетаются без удара. Череп Древнего Лешего склоняется: «Твоя метка пахнет пеплом Збруча, ведун. Отдашь отзвук очага и выкуп Нави ради мира у Затопленного кургана — или поднимешь клинок?»',
    uk: 'Коріння повільно сплітається без удару. Череп Прадавнього Лісовика схиляється: «Твоя мітка тхне попелом Збруча. Віддаси відлуння вогнища і викуп Наві заради миру біля кургану — чи піднімеш клинок?»',
    pl: 'Korzenie zwijają się bez ciosu. Czaszka Leszego pochyla się: „Twe znamię pachnie popiołem Zbrucza. Oddasz rezonans ogniska i okup Nawi, by przejść ku kurhanowi — czy wzniesiesz stal?”',
    fr: 'Les racines s’enroulent sans frapper. Le crâne du Lechy s’incline : « Ta marque sent la cendre de Zbroutch. Offres-tu résonance et tribut pour passer vers le Tumulus — ou lèves-tu l’acier ? »',
    de: 'Wurzeln winden sich ohne Schlag. Der Hirschschädel des Leszy neigt sich: „Dein Mal riecht nach Sbrutsch-Asche. Zahlst du Resonanz und Tribut für Frieden am Hügelgrab — oder hebst du die Klinge?“',
    es: 'Las raíces se enroscan sin golpear. El cráneo del Leshy se inclina: “Tu marca huele a ceniza de Zbruch. ¿Entregas resonancia y tributo para pasar al Túmulo — o alzas el acero?”',
    pt: 'As raízes se enrolam sem golpear. O crânio do Leshy inclina-se: “Sua marca cheira a cinzas de Zbruch. Oferece ressonância e tributo para cruzar ao Túmulo — ou ergue a lâmina?”',
    it: 'Le radici si attorcigliano senza colpire. Il teschio del Leshy si china: “Il tuo marchio sa di cenere di Zbruch. Offri risonanza e tributo per il Tumulo — o alzi la lama?”',
    zh: '树根缓缓盘绕，却并未袭来。太古林精偏过鹿骨头颅：“你的烙印带着兹布鲁奇的余烬味。交出共鸣或买路银钱以和平跨过水淹古冢——还是拔剑相向？”',
    ja: '根は襲うことなく静かに蠢く。古のレーシィが鹿の頭蓋を傾ける。「お前の烙印はズブルチの灰の匂いがする。古墳への道を平和に通るため共鳴か銀を捧げるか――それとも剣を取るか？」',
    vi: 'Rễ cây cuộn chậm rãi không tấn công. Đầu lâu hươu của Cổ Thần Leshy nghiêng xuống: “Ấn ký ngươi sặc mùi tro Zbruch. Giao nộp Cộng Hưởng hay bạc chuộc để qua Gò Ngập — hay tuốt kiếm?”',
    ar: 'تلتف الجذور ببطء دون هجوم. يميل جمجم ليشي: «وسمك يفوح برماد زبروتش. أتقدم صدى الموقد وفدية ناف لتعبر إلى التلّ المغمور — أم ترفع السيف؟»',
    fa: 'ریشه‌ها بی‌آنکه ضربه بزنند آرام می‌پیچند. جمجمه لشی خم می‌شود: «داغ تو بوی خاکستر زبروچ می‌دهد. پژواک یا باج می‌دهی تا از کنار گورپشته بگذری — یا شمشیر می‌کشی؟»',
    elv: 'Thûn rîd ú-maeth. Taur-Hîr bethas: «Teith lîn nîn lith Zbruch. Anno lîn-súl ar celeb an sídh mi Haudh — egor orthoro megil?»',
    orc: 'ROOTS CURL SLOW WITHOUT HITIN’! BIG TREE-DEMON RUMBLES: “PAY TOLL OR HEARTH-ECHO TO PASS PEACEFUL TO DA MOUND — OR GET KRUMPED!”',
  },
  LESHY_PARLEY_SISTER: {
    en: '“Her silver thread hangs upon the barrow steps below the dam,” the Leshy rumbles. “Pay the hearthlight resonance or fifty silver, and my boughs step aside.”',
    ru: '«Её серебряная лента ждёт на ступенях кургана за плотиной, — гудит Леший. — Отдай свет резонанса или пятьдесят серебра, и мои ветви расступятся.»',
    uk: '«Її срібна стрічка чекає на сходах кургану за греблею, — гуде Лісовик. — Віддай світло резонансу або п’ятдесят срібняків, і мої гілки розступляться.»',
    pl: '„Jej srebrna wstążka spoczywa na schodach kurhanu za tamą” — dudni Leszy. „Oddaj światło rezonansu lub pięćdziesiąt srebra, a moje gałęzie ustąpią.”',
    fr: '« Son ruban d’argent attend sur les marches sous le barrage », gronde le Lechy. « Offre ta résonance ou cinquante pièces d’argent, et mes branches s’écarteront. »',
    de: '„Ihr silbernes Band liegt auf den Stufen hinter dem Damm“, grollt der Leszy. „Gib Resonanz oder fünfzig Silber, und mein Geäst weicht.“',
    es: '“Su cinta de plata aguarda en los escalones tras la presa”, ruge el Leshy. “Entrega resonancia o cincuenta de plata y mis ramas se apartarán.”',
    pt: '“Sua fita prateada espera nos degraus além da represa”, ruge o Leshy. “Pague ressonância ou cinquenta pratas e meus galhos abrirão caminho.”',
    it: '“Il suo nastro d’argento attende sui gradini oltre la diga”, tuona il Leshy. “Offri risonanza o cinquanta d’argento e i miei rami si scosteranno.”',
    zh: '“她的银丝带就在水坝下方的古冢石阶上，”林精低沉轰鸣，“交出共鸣或五十枚银币，我的枝蔓自会退开。”',
    ja: '「彼女の銀のリボンは堰の下の石段にある」とレーシィが唸る。「共鳴の光か銀貨五十枚を差し出せば、我が枝は道を譲ろう。」',
    vi: '“Dải ruy-băng bạc của nàng nằm trên bậc thềm sau đập nước,” Leshy gầm vang. “Trao Cộng Hưởng hoặc năm mươi bạc, cành cây của ta sẽ dạt ra.”',
    ar: '«شريطها الفضي ينتظر عند درجات التلّ خلف السدّ»، يزمجر ليشي. «ادفع صدى النور أو خمسين فضة وستتنحّى أغصاني.»',
    fa: '«روبان نقره‌ای‌اش روی پله‌های گورپشته آن‌سوی سد منتظر است.» لشی غرید: «پژواک یا پنجاه نقره بده تا شاخه‌هایم کنار بروند.»',
    elv: '«Rîf celeb dîn mi phend nu i-nand,» pedi Taur-Hîr. «Anno súl egor lepen celeb ar menna.»',
    orc: '“HER SILVER RIBBON SITS ON DA STEPS UNDER DA DAM! PAY ECHO OR 50 SHINIES AN’ MY BRANCHES MOVE ASIDE!”',
  },
  CHOICE_LESHY_TRUCE: {
    en: 'Seal the Mire Truce (Offer 50 Silver / Hearthlight -> Gain Antler Trophy & Resonance)',
    ru: 'Заключить перемирие топи (Отдать 50 серебра / свет -> Трофей и Резонанс)',
    uk: 'Укласти перемир’я мочарів (Віддати 50 срібла / світло -> Трофей і Резонанс)',
    pl: 'Zawrzyj rozejm bagien (Oddaj 50 Srebra / światło -> Trofeum i Rezonans)',
    fr: 'Sceller la trêve du marais (50 Argent / flamme -> Trophée & Résonance)',
    de: 'Moorfrieden schließen (50 Silber / Licht -> Trophäe & Resonanz)',
    es: 'Sellar la tregua del pantano (50 Plata / luz -> Trofeo y Resonancia)',
    pt: 'Selar a trégua do pântano (50 Prata / luz -> Troféu e Ressonância)',
    it: 'Suggella la tregua (50 Argento / luce -> Trofeo e Risonanza)',
    zh: '缔结沼泽休战盟约（支付 50 银币 / 炉火 -> 获得鹿角战利品与共鸣）',
    ja: '沼の休戦を結ぶ（銀貨50または共鳴 -> 戦利品＆共鳴獲得）',
    vi: 'Lập hòa ước đầm lầy (Trả 50 Bạc / Ánh lửa -> Nhận Chiến tích & Cộng Hưởng)',
    ar: 'إبرام هدنة المستنقع (50 فضة / نور -> غنيمة ورنين)',
    fa: 'بستن صلح باتلاق (۵۰ نقره / روشنی -> غنیمت و طنین)',
    elv: 'Teitho sídh (50 Celeb / Calad -> Aglar & Súl)',
    orc: 'MAKE SWAMP TRUCE (PAY 50 SHINIES -> GET HORNS & MAGIC-ECHO)',
  },
  CHOICE_LESHY_FIGHT: {
    en: 'Defy the Pact & Draw Steel!',
    ru: 'Отвергнуть обет и обнажить клинок!',
    uk: 'Відкинути обіт і оголити клинок!',
    pl: 'Odrzuć pakt i dobądź ostrza!',
    fr: 'Défier le pacte et tirer l’acier !',
    de: 'Den Pakt brechen und die Klinge ziehen!',
    es: 'Desafiar el pacto y desenvainar el acero',
    pt: 'Desafiar o pacto e sacar a lâmina!',
    it: 'Sfida il patto ed estrai l’acciaio!',
    zh: '违逆誓约，拔剑迎战！',
    ja: '誓約を拒み、刃を抜く！',
    vi: 'Khước từ khế ước và rút kiếm!',
    ar: 'تحدّي العهد واستلال النصل!',
    fa: 'رد پیمان و کشیدن شمشیر!',
    elv: 'Gwanna i-gweth ar edro megil!',
    orc: 'NO DEAL! DRAW CHOPPA AN’ KRUMP HIM!',
  },
  LESHY_TRUCE_SEALED: {
    en: 'Boughs part in solemn silence. The Leshy drops an ancient antler shard at your boots and sinks into roots toward the flooded barrow.',
    ru: 'Ветви расступаются в тяжёлом безмолвии. Леший роняет к твоим сапогам древний отросток рога и уходит в корни — путь к затопленному кургану открыт.',
    uk: 'Гілки розступаються у важкій тиші. Лісовик кидає під чоботи давній ріг і йде в коріння — шлях до затопленого кургану відкрито.',
    pl: 'Gałęzie rozstępują się w uroczystej ciszy. Leszy zrzuca u twych stóp odłamek poroża i zapada w korzenie ku zalanemu kurhanowi.',
    fr: 'Les branches s’écartent en silence. Le Lechy dépose un éclat de bois sacré et s’enfonce dans les racines vers le tumulus.',
    de: 'Äste weichen in feierlicher Stille. Der Leszy lässt ein Geweihbruchstück fallen und versinkt in Wurzeln nahe dem Hügelgrab.',
    es: 'Las ramas se apartan en solemne silencio. El Leshy deja caer un fragmento de asta y se hunde hacia el túmulo inundado.',
    pt: 'Os galhos se abrem em silêncio solene. O Leshy deixa um fragmento de chifre e afunda nas raízes rumo ao túmulo.',
    it: 'I rami si scostano in solenne silenzio. Il Leshy lascia cadere un palco antico e affonda verso il tumulo.',
    zh: '枝桠在肃穆的静默中退散。林精留下一枚古角残片，沉入根须之中，通往水淹古冢的道路就此敞开。',
    ja: '厳かな静寂の中、枝葉が道を開く。レーシィは古い角の欠片を足元に落とし、古墳へと続く根の中へ姿を消した。',
    vi: 'Cành cây dạt sang hai bên trong sự tĩnh lặng trang nghiêm. Leshy thả lại mảnh sừng cổ xưa và chìm vào rễ cây hướng về gò mộ.',
    ar: 'تنفرج الأغصان في صمت مهيب. يُسقط ليشي شظية قرن عتيق ويغوص في الجذور نحو التلّ المغمور.',
    fa: 'شاخه‌ها در سکوتی سنگین کنار می‌روند. لشی تکه شاخی کهن می‌اندازد و در ریشه‌ها به سوی گورپشته فرو می‌رود.',
    elv: 'Golf ranna mi dínen. Taur-Hîr anna rîf-aglar ar dadhra na i-haudh nîn.',
    orc: 'BRANCHES MOVE ASIDE! BIG TREE-DEMON DROPS A HORN TROPHY AN’ SINKS INTO DA MUD BY DA FLOODED MOUND!',
  },
  LESHY_ANGERED: {
    en: '“Then feed the roots with silver and marrow!” The Ancient Leshy roars, raising bark shields!',
    ru: '«Тогда накорми корни серебром и кровью!» — ревёт Древний Леший, поднимая броню из коры!',
    uk: '«Тоді нагодуй коріння сріблом і кров’ю!» — реве Прадавній Лісовик!',
    pl: '„Nakarm więc korzenie srebrem i szpikiem!” — ryczy Pradawny Leszy!',
    fr: '« Alors nourris les racines d’argent et de moelle ! » rugit l’Ancien Lechy !',
    de: '„Dann nähre die Wurzeln mit Silber und Mark!“ brüllt der Uralte Leszy!',
    es: '“¡Alimenta entonces las raíces con plata y tuétano!” ruge el Antiguo Leshy!',
    pt: '“Então alimente as raízes com prata e tutano!” ruge o Leshy Ancião!',
    it: '“Allora nutri le radici con argento e midollo!” ruggisce l’Antico Leshy!',
    zh: '“那就用银血与骨髓来滋养树根吧！”太古林精怒吼着举起树皮护盾！',
    ja: '「ならば銀と骨髄で我が根を養え！」古のレーシィが咆哮し、樹皮の盾を構えた！',
    vi: '“Vậy hãy lấy bạc và tủy xương nuôi rễ cây ta!” Cổ Thần Leshy gầm thét!',
    ar: '«إذن أطعم الجذور بالفضة والنخاع!» يزمجر ليشي القديم رافعاً دروع اللحاء!',
    fa: '«پس ریشه‌ها را با نقره و مغز استخوان سیر کن!» لشی باستانی غرش کشید!',
    elv: '«Mado i-thûn na celeb ar sereg!» ramma Taur-Hîr!',
    orc: '“FEED DA ROOTS WITH YER BONES!” DA TREE-BOSS ROARS AN’ CHARGIN’!',
  },
};

interface LocalizedQuestNode {
  title: string;
  desc: Record<PlayerMotivationId, string>;
}

const QUEST_LOCALIZED: Record<QuestNodeId, Record<LanguageCode, LocalizedQuestNode>> = {
  awakening_oath: {
    en: {
      title: 'Ashes of the Mire',
      desc: {
        break_curse: 'The Nav Brand throbs beneath your ribs; seek Zoryana or Elder Miroslav by the smoky huts.',
        find_sister: 'Three winters gone, your sister vanished past these marshes. Question the villagers first.',
        pay_debt: 'A silver debt clings to the elder’s table. Confront Miroslav and weigh what this mire owes you.',
      },
    },
    ru: {
      title: 'Пепел у брода',
      desc: {
        break_curse: 'Метка Нави жжёт под рёбрами — расспросите Зоряну или старосту Мирослава у дымных изб.',
        find_sister: 'Три зимы назад ваша сестра ушла за огнями в эти топи. Расспросите знахарку и старосту.',
        pay_debt: 'Кровавый долг зовёт к столу старосты. Взыщите плату и узнайте цену местной сделки.',
      },
    },
    uk: {
      title: 'Попіл біля броду',
      desc: {
        break_curse: 'Мітка Наві палить під ребрами — розпитайте Зоряну чи старосту Мирослава біля хат.',
        find_sister: 'Три зими тому ваша сестра пішла за вогнями в ці мочарі. Розпитайте селян.',
        pay_debt: 'Кривавий борг кличе до столу старости. Стягніть платню та дізнайтеся ціну угоди.',
      },
    },
    pl: {
      title: 'Popioły u Brodu',
      desc: {
        break_curse: 'Znamię Nawi pulsuje pod żebrami; porozmawiaj z Zoryaną lub sołtysem Mirosławem przy chatach.',
        find_sister: 'Trzy zimy temu twoja siostra zniknęła w tych bagnach. Wypytaj najpierw mieszkańców.',
        pay_debt: 'Dług srebra ciąży na stole sołtysa. Stań przed Mirosławem i upomnij się o zapłatę.',
      },
    },
    fr: {
      title: 'Cendres du Gué',
      desc: {
        break_curse: 'La Marque de Nav bat sous tes côtes ; parle à Zoryana ou à Miroslav près des chaumières.',
        find_sister: 'Il y a trois hivers, ta sœur a disparu dans ces marais. Interroge d’abord les villageois.',
        pay_debt: 'Une dette d’argent pèse sur la table de l’ancien. Confronte Miroslav.',
      },
    },
    de: {
      title: 'Asche an der Furt',
      desc: {
        break_curse: 'Das Naw-Mal pocht unter deinen Rippen; sprich mit Zoryana oder Ältestem Miroslav bei den Hütten.',
        find_sister: 'Vor drei Wintern verschwand deine Schwester im Moor. Befrage zuerst die Dorfbewohner.',
        pay_debt: 'Eine Silberschuld klebt am Tisch des Ältesten. Stelle Miroslav zur Rede.',
      },
    },
    es: {
      title: 'Cenizas del Vado',
      desc: {
        break_curse: 'La Marca de Nav late bajo tus costillas; busca a Zoryana o al anciano Miroslav junto a las chozas.',
        find_sister: 'Hace tres inviernos tu hermana desapareció tras estos pantanos. Interroga a los aldeanos.',
        pay_debt: 'Una deuda de plata mancha la mesa del anciano. Confronta a Miroslav.',
      },
    },
    pt: {
      title: 'Cinzas do Vau',
      desc: {
        break_curse: 'A Marca de Nav pulsa sob suas costelas; procure Zoryana ou Miroslav junto às cabanas.',
        find_sister: 'Há três invernos sua irmã sumiu além destes pântanos. Pergunte aos aldeões primeiro.',
        pay_debt: 'Uma dívida de prata pesa na mesa do ancião. Confronte Miroslav.',
      },
    },
    it: {
      title: 'Ceneri al Guado',
      desc: {
        break_curse: 'Il Marchio di Nav pulsa sotto le costole; cerca Zoryana o Miroslav presso le capanne.',
        find_sister: 'Tre inverni fa tua sorella svanì oltre queste paludi. Interroga prima gli abitanti.',
        pay_debt: 'Un debito d’argento grava sul tavolo dell’anziano. Affronta Miroslav.',
      },
    },
    zh: {
      title: '浅滩余烬',
      desc: {
        break_curse: '幽冥烙印在肋下搏动；前往烟雾缭绕的木屋旁寻找佐里亚娜或长老米罗斯拉夫。',
        find_sister: '三年前的冬天，你妹妹消失在这片沼泽彼端。先向村民打听吧。',
        pay_debt: '长老的桌上欠着一笔银债。去质问米罗斯拉夫。',
      },
    },
    ja: {
      title: '浅瀬の灰',
      desc: {
        break_curse: '肋の下でナヴィの烙印が疼く。小屋の傍らのゾリャーナか長老ミロスラフに話を聞け。',
        find_sister: '三度目の冬前、妹はこの沼の向こうへ消えた。まずは村人に尋ねよ。',
        pay_debt: '長老の卓に銀の貸しがある。ミロスラフを問い詰めろ。',
      },
    },
    vi: {
      title: 'Tro Tàn Bến Cạn',
      desc: {
        break_curse: 'Ấn Nav nhói lên dưới lồng ngực; hãy tìm Zoryana hoặc Trưởng làng Miroslav bên những túp lều.',
        find_sister: 'Ba mùa đông trước, em gái ngươi biến mất qua đầm lầy này. Hãy hỏi dân làng trước.',
        pay_debt: 'Món nợ bạc đè nặng trên bàn trưởng làng. Đối chất Miroslav.',
      },
    },
    ar: {
      title: 'رماد المخاضة',
      desc: {
        break_curse: 'وسم ناف ينبض تحت أضلاعك؛ ابحث عن زوريانا أو الشيخ ميروسلاف قرب الأكواخ.',
        find_sister: 'قبل ثلاثة شتاءات اختفت أختك خلف المستنقع. اسأل القرويين أولاً.',
        pay_debt: 'دين فضة يثقل طاولة الشيخ. واجه ميروسلاف.',
      },
    },
    fa: {
      title: 'خاکستر گدار',
      desc: {
        break_curse: 'داغ ناو زیر دنده‌هایت می‌تپد؛ نزد زوریانا یا میروسلاو کنار کلبه‌ها برو.',
        find_sister: 'سه زمستان پیش خواهرت آن‌سوی باتلاق ناپدید شد. نخست از روستاییان بپرس.',
        pay_debt: 'بدهی نقره بر میز ریش‌سفید سنگینی می‌کند. با میروسلاو روبه‌رو شو.',
      },
    },
    elv: {
      title: 'Lith i-Athrad',
      desc: {
        break_curse: 'Teith-Morgul rína nu rîf lîn; hirio Zoryana egor Miroslav mi coar.',
        find_sister: 'Nel rhîw io thêl lîn gwannas nu rhovan. Maetho i-nost.',
        pay_debt: 'Lûth celeb or sar Miroslav. Pedo na dîn.',
      },
    },
    orc: {
      title: 'ASHES AT DA FORD',
      desc: {
        break_curse: 'BLOOD-BRAND BURNS UNDER RIBS! TALK TO ZORYANA OR CHIEF MIROSLAV BY DA HUTS.',
        find_sister: 'YER SISTER VANISHED IN DIS BOG THREE WINTERS BACK! QUESTION DA VILLAGERS.',
        pay_debt: 'SILVER DEBT SITS ON DA CHIEF’S TABLE! SHAKE DOWN MIROSLAV.',
      },
    },
  },
  village_rumors: {
    en: {
      title: 'Whispers Under Eaves',
      desc: {
        break_curse: 'Follow the cold blood-scent north with Vedun Sense [E] toward the carved Zbruch idol.',
        find_sister: 'Follow the marsh lantern tracks north with [E] — Zbruch stones remember everyone who passed.',
        pay_debt: 'Track the elder’s gold trail north toward Zbruch [E] to uncover who sealed the bargain.',
      },
    },
    ru: {
      title: 'Шёпот под стрехой',
      desc: {
        break_curse: 'Идите на север по холодному следу [E] к резному идолу Збруча.',
        find_sister: 'Держите путь на север с чутьём [E] — камни Збруча помнят каждого путника.',
        pay_debt: 'Ступайте на север по следу серебра [E] к капищу Збруча и раскройте обет старосты.',
      },
    },
    uk: {
      title: 'Шепіт під стріхою',
      desc: {
        break_curse: 'Йдіть на північ по холодному сліду [E] до різьбленого ідола Збруча.',
        find_sister: 'Тримайте шлях на північ із чуттям [E] — камені Збруча пам’ятають кожного.',
        pay_debt: 'Рушайте на північ слідом срібла [E] до капища Збруча і розкрийте змову старости.',
      },
    },
    pl: {
      title: 'Szepty pod Strzechą',
      desc: {
        break_curse: 'Podążaj za zimnym śladem krwi na północ ze Zmysłem [E] ku posągowi Zbrucza.',
        find_sister: 'Śledź bagienne ślady na północ z [E] — kamienie Zbrucza pamiętają każdego.',
        pay_debt: 'Trop złoty ślad sołtysa na północ ku Zbruczowi [E].',
      },
    },
    fr: {
      title: 'Murmures sous les Avant-Toits',
      desc: {
        break_curse: 'Suis la trace de sang vers le nord avec le Sens [E] jusqu’à l’idole de Zbroutch.',
        find_sister: 'Suis les traces vers le nord avec [E] — les pierres de Zbroutch se souviennent.',
        pay_debt: 'Remonte la piste d’argent vers Zbroutch [E] pour révéler le marché.',
      },
    },
    de: {
      title: 'Flüstern unter Dächern',
      desc: {
        break_curse: 'Folge der kalten Blutspur nach Norden mit Wedun-Sinn [E] zum Sbrutsch-Idol.',
        find_sister: 'Folge den Spuren nach Norden mit [E] — die Sbrutsch-Steine erinnern sich.',
        pay_debt: 'Verfolge die Goldspur des Ältesten nach Norden zum Sbrutsch-Idol [E].',
      },
    },
    es: {
      title: 'Susurros bajo el Alero',
      desc: {
        break_curse: 'Sigue el rastro frío al norte con Sentido [E] hacia el ídolo de Zbruch.',
        find_sister: 'Sigue los rastros hacia el norte con [E]; las piedras de Zbruch recuerdan.',
        pay_debt: 'Rastrea el oro del anciano hacia Zbruch [E] para descubrir el pacto.',
      },
    },
    pt: {
      title: 'Sussurros sob os Beirais',
      desc: {
        break_curse: 'Siga a trilha de sangue ao norte com o Sentido [E] rumo ao ídolo de Zbruch.',
        find_sister: 'Siga os rastros ao norte com [E] — as pedras de Zbruch lembram de todos.',
        pay_debt: 'Rastreie o ouro do ancião até Zbruch [E] para expor a barganha.',
      },
    },
    it: {
      title: 'Sussurri sotto le Gronde',
      desc: {
        break_curse: 'Segui la scia fredda a nord col Senso [E] verso l’idolo di Zbruch.',
        find_sister: 'Segui le tracce a nord con [E]: le pietre di Zbruch ricordano.',
        pay_debt: 'Segui la pista d’oro dell’anziano a nord verso Zbruch [E].',
      },
    },
    zh: {
      title: '檐下低语',
      desc: {
        break_curse: '开启巫猎感知 [E] 沿寒血踪迹向北前往兹布鲁奇神像。',
        find_sister: '用感知 [E] 向北追踪沼灯印记——兹布鲁奇石碑记得每位过客。',
        pay_debt: '用 [E] 向北追查长老的银币踪迹，揭开兹布鲁奇的交易真相。',
      },
    },
    ja: {
      title: '軒下の囁き',
      desc: {
        break_curse: '感知 [E] で冷たい血の匂いを追い、北のズブルチ像へ向かえ。',
        find_sister: '感知 [E] で北の灯りの跡を追え――ズブルチの石は過ぎ去りし者を覚えている。',
        pay_debt: '長老の銀の軌跡を [E] で追い、ズブルチで交わされた契約を暴け。',
      },
    },
    vi: {
      title: 'Lời Thì Thầm Dưới Mái',
      desc: {
        break_curse: 'Lần theo dấu máu lạnh về phía bắc bằng Giác Quan [E] tới tượng thần Zbruch.',
        find_sister: 'Theo dấu đèn lồng về bắc bằng [E] — đá Zbruch ghi nhớ mọi người đi qua.',
        pay_debt: 'Truy vết bạc của trưởng làng về hướng Zbruch [E] để vạch trần giao kèo.',
      },
    },
    ar: {
      title: 'همسات تحت الأسقف',
      desc: {
        break_curse: 'اتبع أثر الدم البارد شمالاً بحاسة الفيدون [E] نحو صنم زبروتش.',
        find_sister: 'تتبع آثار الفانوس شمالاً بـ [E] — أحجار زبروتش تتذكر كل عابر.',
        pay_debt: 'تتبع أثر فضة الشيخ نحو زبروتش [E] لكشف الصفقة.',
      },
    },
    fa: {
      title: 'زمزمه‌های زیر بام',
      desc: {
        break_curse: 'با حس ودون [E] رد خون سرد را به شمال تا بت زبروچ دنبال کن.',
        find_sister: 'رد فانوس را با [E] به شمال دنبال کن — سنگ‌های زبروچ همه را به یاد دارند.',
        pay_debt: 'رد سکه ریش‌سفید را تا زبروچ [E] بگیر تا پیمان را برملا کنی.',
      },
    },
    elv: {
      title: 'Lhossui nu Thêl',
      desc: {
        break_curse: 'Apho rîn sereg-ring forod na Zbruch na Hên [E].',
        find_sister: 'Apho rîn calmar forod na [E] — gond Zbruch enyara.',
        pay_debt: 'Hirio rîn malt Miroslav na Zbruch [E].',
      },
    },
    orc: {
      title: 'WHISPERS IN DA BOG',
      desc: {
        break_curse: 'SNIFF COLD BLOOD NORTH WITH [E] TO DA ZBRUCH TOTEM!',
        find_sister: 'FOLLOW LANTERN TRACKS NORTH WITH [E] — ZBRUCH ROCKS REMEMBER!',
        pay_debt: 'TRACK DA CHIEF’S GOLD NORTH TO ZBRUCH [E]!',
      },
    },
  },
  zbruch_braziers: {
    en: {
      title: 'Hearthlight of Zbruch',
      desc: {
        break_curse: 'Kindle all three Zbruch altar braziers with Svarog flame or [E] to calm the Nav Brand.',
        find_sister: 'Reignite the three sunken Zbruch braziers so ancestral light reveals her trail.',
        pay_debt: 'Light the three altar braziers at Zbruch to claim the shrine’s forgotten silver hoard.',
      },
    },
    ru: {
      title: 'Огни Збруча',
      desc: {
        break_curse: 'Зажгите три чаши у капища Збруча пламенем Сварога или [E], чтобы укротить метку Нави.',
        find_sister: 'Разожгите три потухшие чаши Збруча — пусть огонь предков осветит её след.',
        pay_debt: 'Воспламените три жертвенные чаши Збруча и заберите сокрытое серебро капища.',
      },
    },
    uk: {
      title: 'Вогні Збруча',
      desc: {
        break_curse: 'Запаліть три чаші біля капища Збруча полум’ям Сварога чи [E], щоб приборкати мітку Наві.',
        find_sister: 'Розпаліть три згаслі чаші Збруча — хай вогонь предків освітить її слід.',
        pay_debt: 'Запаліть три жертовні чаші Збруча і заберіть приховане срібло.',
      },
    },
    pl: {
      title: 'Ognie Zbrucza',
      desc: {
        break_curse: 'Rozpal trzy znicze ołtarza Zbrucza ogniem Swaroga lub [E], by uciszyć Znamię Nawi.',
        find_sister: 'Roznieć trzy wygasłe znicze Zbrucza, aby światło przodków wskazało jej ślad.',
        pay_debt: 'Zapal trzy znicze Zbrucza, by zdobyć zapomniane srebro kapliczki.',
      },
    },
    fr: {
      title: 'Flammes de Zbroutch',
      desc: {
        break_curse: 'Allume les trois braseros de Zbroutch avec Svarog ou [E] pour apaiser la Marque.',
        find_sister: 'Rallume les trois braseros de Zbroutch pour révéler sa trace.',
        pay_debt: 'Allume les trois braseros de Zbroutch pour réclamer le trésor d’argent.',
      },
    },
    de: {
      title: 'Herdfeuer von Sbrutsch',
      desc: {
        break_curse: 'Entzünde alle drei Sbrutsch-Schalen mit Swarog oder [E], um das Naw-Mal zu besänftigen.',
        find_sister: 'Entfache die drei Sbrutsch-Schalen neu, damit das Ahnenlicht ihre Spur zeigt.',
        pay_debt: 'Entzünde die drei Altarschalen bei Sbrutsch für das verborgene Silber.',
      },
    },
    es: {
      title: 'Fuegos de Zbruch',
      desc: {
        break_curse: 'Enciende los tres braseros de Zbruch con Svarog o [E] para calmar la Marca de Nav.',
        find_sister: 'Reaviva los tres braseros de Zbruch para que la luz ancestral revele su rastro.',
        pay_debt: 'Ilumina los tres braseros del altar para reclamar la plata olvidada.',
      },
    },
    pt: {
      title: 'Chamas de Zbruch',
      desc: {
        break_curse: 'Acenda os três braseiros de Zbruch com Svarog ou [E] para acalmar a Marca de Nav.',
        find_sister: 'Reacenda os três braseiros de Zbruch para revelar o rastro dela.',
        pay_debt: 'Acenda os três braseiros do altar de Zbruch pela prata esquecida.',
      },
    },
    it: {
      title: 'Fuochi di Zbruch',
      desc: {
        break_curse: 'Accendi tutti e tre i bracieri di Zbruch con Svarog o [E] per placare il Marchio.',
        find_sister: 'Riaccendi i tre bracieri di Zbruch per rivelare le sue tracce.',
        pay_debt: 'Accendi i tre bracieri di Zbruch per reclamare l’argento perduto.',
      },
    },
    zh: {
      title: '兹布鲁奇圣火',
      desc: {
        break_curse: '用斯瓦罗格之火或 [E] 点燃三座兹布鲁奇火盆以平息幽冥烙印。',
        find_sister: '重燃三座兹布鲁奇火盆，让先祖圣光照出她的踪迹。',
        pay_debt: '点亮兹布鲁奇的三座祭坛火盆，取回神龛封存的银币。',
      },
    },
    ja: {
      title: 'ズブルチの聖火',
      desc: {
        break_curse: 'スヴァローグの炎か [E] でズブルチの三つの火鉢を灯し、烙印を鎮めよ。',
        find_sister: '三つの火鉢を再点火し、祖先の光で妹の軌跡を照らせ。',
        pay_debt: '三つの祭壇の火鉢を灯し、忘れられた銀貨を手に入れろ。',
      },
    },
    vi: {
      title: 'Ánh Lửa Zbruch',
      desc: {
        break_curse: 'Thắp sáng cả ba lò hương Zbruch bằng Svarog hoặc [E] để làm dịu Ấn Nav.',
        find_sister: 'Thắp lại ba lò hương Zbruch để ánh sáng tổ tiên soi đường nàng.',
        pay_debt: 'Thắp sáng ba lò hương tế đàn Zbruch để lấy kho bạc bị lãng quên.',
      },
    },
    ar: {
      title: 'أنوار زبروتش',
      desc: {
        break_curse: 'أشعل مواقد زبروتش الثلاثة بشعلة سفاروغ أو [E] لتهدئة وسم ناف.',
        find_sister: 'أعد إشعال مواقد زبروتش الثلاثة ليكشف نور الأجداد أثرها.',
        pay_debt: 'أشعل المواقد الثلاثة لاسترداد فضة المزار المنسية.',
      },
    },
    fa: {
      title: 'روشنایی زبروچ',
      desc: {
        break_curse: 'هر سه آتشدان زبروچ را با شعله اسواروگ یا [E] روشن کن تا داغ ناو آرام گیرد.',
        find_sister: 'سه آتشدان زبروچ را دوباره بیفروز تا نور نیاکان رد او را نشان دهد.',
        pay_debt: 'سه آتشدان محراب زبروچ را روشن کن تا نقره فراموش‌شده را بستانی.',
      },
    },
    elv: {
      title: 'Calad Zbruch',
      desc: {
        break_curse: 'Calad i-nel brasen Zbruch na Svarog egor [E] an súl Morgul.',
        find_sister: 'En-calad i-nel naur Zbruch an cen rîn dîn.',
        pay_debt: 'Calad i-nel naur an celeb Zbruch.',
      },
    },
    orc: {
      title: 'LIGHT DA ZBRUCH POTS',
      desc: {
        break_curse: 'BURN ALL THREE ZBRUCH POTS WITH SVAROG OR [E] TO COOL BLOOD-BRAND!',
        find_sister: 'LIGHT DA THREE POTS AT ZBRUCH TO SPOT HER TRACKS!',
        pay_debt: 'BURN DA THREE POTS AT ZBRUCH AN’ LOOT DA SILVER!',
      },
    },
  },
  shrine_reckoning: {
    en: {
      title: 'The Blood Oath',
      desc: {
        break_curse: 'Commune with the Zbruch Idol [E] and judge the Nav spirit binding the curse.',
        find_sister: 'Touch the cold stone of Zbruch [E] to hear what the mire spirit saw three winters past.',
        pay_debt: 'Parley with the Zbruch spirit [E] — ally for warded steel or shatter it for cold silver.',
      },
    },
    ru: {
      title: 'Кровавая клятва',
      desc: {
        break_curse: 'Коснитесь идола Збруча [E] и решите судьбу духа Нави, держащего проклятие.',
        find_sister: 'Призовите чутьё у идола Збруча [E] и узнайте у духа о судьбе пропавшей.',
        pay_debt: 'Сговоритесь с духом Збруча [E] — примите оберег предков или рассеките тень ради серебра.',
      },
    },
    uk: {
      title: 'Кривава клятва',
      desc: {
        break_curse: 'Торкніться ідола Збруча [E] і вирішіть долю духа Наві, що тримає прокляття.',
        find_sister: 'Прикличте духа біля ідола Збруча [E] і дізнайтеся про долю зниклої.',
        pay_debt: 'Поговоріть із духом Збруча [E] — прийміть оберіг або розсічіть тінь заради срібла.',
      },
    },
    pl: {
      title: 'Krwawa Przysięga',
      desc: {
        break_curse: 'Porozmawiaj z Posągiem Zbrucza [E] i osądź ducha Nawi pętającego klątwę.',
        find_sister: 'Dotknij zimnego kamienia Zbrucza [E], by usłyszeć, co duch widział trzy zimy temu.',
        pay_debt: 'Pertraktuj z duchem Zbrucza [E] — weź ochronę albo rozbij go dla srebra.',
      },
    },
    fr: {
      title: 'Le Serment de Sang',
      desc: {
        break_curse: 'Communie avec l’Idole de Zbroutch [E] et juge l’esprit de Nav.',
        find_sister: 'Touche la pierre de Zbroutch [E] pour savoir ce que l’esprit a vu.',
        pay_debt: 'Parlemente avec l’esprit de Zbroutch [E] — alliance ou argent froid.',
      },
    },
    de: {
      title: 'Der Blutbund',
      desc: {
        break_curse: 'Berühre das Sbrutsch-Idol [E] und richte über den Naw-Geist des Fluchs.',
        find_sister: 'Berühre den Sbrutsch-Stein [E], um zu hören, was der Geist vor drei Wintern sah.',
        pay_debt: 'Verhandle mit dem Sbrutsch-Geist [E] — Ahnenschutz oder kaltes Silber.',
      },
    },
    es: {
      title: 'El Pacto de Sangre',
      desc: {
        break_curse: 'Comulga con el Ídolo de Zbruch [E] y juzga al espíritu de Nav.',
        find_sister: 'Toca la piedra fría de Zbruch [E] para oír lo que el espíritu vio.',
        pay_debt: 'Parlamenta con el espíritu de Zbruch [E] — protección o plata fría.',
      },
    },
    pt: {
      title: 'O Pacto de Sangue',
      desc: {
        break_curse: 'Comungue com o Ídolo de Zbruch [E] e julgue o espírito de Nav.',
        find_sister: 'Toque a pedra fria de Zbruch [E] para ouvir o que o espírito viu.',
        pay_debt: 'Negocie com o espírito de Zbruch [E] — proteção ou prata fria.',
      },
    },
    it: {
      title: 'Il Patto di Sangue',
      desc: {
        break_curse: 'Comunica con l’Idolo di Zbruch [E] e giudica lo spirito di Nav.',
        find_sister: 'Tocca la pietra fredda di Zbruch [E] per udire ciò che lo spirito vide.',
        pay_debt: 'Tratta con lo spirito di Zbruch [E] — guardia sacra o freddo argento.',
      },
    },
    zh: {
      title: '血色誓约',
      desc: {
        break_curse: '触摸兹布鲁奇神像 [E]，裁决维系诅咒的幽冥残灵。',
        find_sister: '轻触兹布鲁奇寒石 [E]，倾听泽灵三冬前的见证。',
        pay_debt: '与兹布鲁奇之灵交涉 [E]——受护佑，或击碎换取银币。',
      },
    },
    ja: {
      title: '血の誓約',
      desc: {
        break_curse: 'ズブルチ像 [E] に触れ、呪いを繋ぐナヴィの霊を裁け。',
        find_sister: 'ズブルチの石 [E] に触れ、三冬前に霊が見たものを聴け。',
        pay_debt: 'ズブルチの霊と交渉せよ [E]――加護を得るか、銀を奪うか。',
      },
    },
    vi: {
      title: 'Lời Thề Máu',
      desc: {
        break_curse: 'Giao cảm với Tượng Thần Zbruch [E] và phán xét linh hồn Nav.',
        find_sister: 'Chạm vào phiến đá lạnh Zbruch [E] để nghe điều linh hồn chứng kiến.',
        pay_debt: 'Thương thuyết với linh hồn Zbruch [E] — nhận hộ thuẫn hoặc đoạt bạc.',
      },
    },
    ar: {
      title: 'عهد الدم',
      desc: {
        break_curse: 'تواصل مع صنم زبروتش [E] واحكم على روح ناف.',
        find_sister: 'المس حجر زبروتش البارد [E] لتسمع ما رأته الروح.',
        pay_debt: 'تفاوض مع روح زبروتش [E] — درع الأجداد أم الفضة الباردة.',
      },
    },
    fa: {
      title: 'پیمان خون',
      desc: {
        break_curse: 'با بت زبروچ [E] راز و نیاز کن و درباره روح ناو داوری کن.',
        find_sister: 'سنگ سرد زبروچ [E] را لمس کن تا بشنوی روح چه دید.',
        pay_debt: 'با روح زبروچ [E] چانه بزن — حفاظ نیاکان یا نقره سرد.',
      },
    },
    elv: {
      title: 'I-Gweth Sereg',
      desc: {
        break_curse: 'Pedo na Zbruch [E] ar bado fëa Morgul.',
        find_sister: 'Appo gond ring Zbruch [E] an lasto i-fëa.',
        pay_debt: 'Gwetho na Fëa Zbruch [E] — thand egor celeb.',
      },
    },
    orc: {
      title: 'DA BLOOD DEAL',
      desc: {
        break_curse: 'TALK TO DA ZBRUCH TOTEM [E] AN’ JUDGE DA GHOST!',
        find_sister: 'TOUCH DA COLD ZBRUCH ROCK [E] TO HEAR DA GHOST!',
        pay_debt: 'DEAL WITH DA ZBRUCH GHOST [E] — SHIELD OR SHINIES!',
      },
    },
  },
  shatter_totems: {
    en: {
      title: 'Roots of Bark & Bone',
      desc: {
        break_curse: 'Purge the three bone totems north of the shrine with Svarog [Q] or heavy steel.',
        find_sister: 'Break the three bone totems feeding the mire so the Leshy loses his living bark shield.',
        pay_debt: 'Topple the three blood totems [Q] to strip the Leshy’s armor and harvest trophy silver.',
      },
    },
    ru: {
      title: 'Корни проклятия',
      desc: {
        break_curse: 'Сокрушите три костяных тотема к северу от капища знаком Сварога [Q] или тяжёлым ударом.',
        find_sister: 'Разбейте три тотема Нави [Q], питающие болото — без них рухнет кора чудовища.',
        pay_debt: 'Сметите три проклятых тотема [Q], лишив Лешего брони и добыв серебро.',
      },
    },
    uk: {
      title: 'Корені прокляття',
      desc: {
        break_curse: 'Знищте три кістяні тотеми на північ від капища знаком Сварога [Q] або важким ударом.',
        find_sister: 'Розбийте три тотеми Наві [Q], що живлять болото — без них впаде кора потвори.',
        pay_debt: 'Зметіть три прокляті тотеми [Q], позбавивши Лісовика броні.',
      },
    },
    pl: {
      title: 'Korzenie Kory i Kości',
      desc: {
        break_curse: 'Zniszcz trzy kościane totemy na północ od kapliczki znakiem Swaroga [Q] lub ciężkim ciosem.',
        find_sister: 'Rozbij trzy totemy karmiące bagno, by Leszy stracił tarczę z kory.',
        pay_debt: 'Obal trzy krwawe totemy [Q], zdejmując pancerz Leszego.',
      },
    },
    fr: {
      title: 'Racines d’Écorce et d’Os',
      desc: {
        break_curse: 'Purge les trois totems d’os au nord avec Svarog [Q] ou une frappe lourde.',
        find_sister: 'Brise les trois totems nourrissant le marais pour affaiblir le Lechy.',
        pay_debt: 'Abats les trois totems de sang [Q] pour briser l’armure du Lechy.',
      },
    },
    de: {
      title: 'Wurzeln aus Rinde & Bein',
      desc: {
        break_curse: 'Tilge die drei Knochentotems nördlich des Schreins mit Swarog [Q] oder starkem Hieb.',
        find_sister: 'Zerstöre die drei Moor-Totems, um dem Leszy seinen Rindenschild zu nehmen.',
        pay_debt: 'Stürze die drei Blut-Totems [Q], um Rüstung zu brechen und Silber zu ernten.',
      },
    },
    es: {
      title: 'Raíces de Corteza y Hueso',
      desc: {
        break_curse: 'Purga los tres tótems de hueso al norte con Svarog [Q] o tajo pesado.',
        find_sister: 'Rompe los tres tótems que alimentan el pantano y desarma la corteza del Leshy.',
        pay_debt: 'Derriba los tres tótems de sangre [Q] para despojar su armadura.',
      },
    },
    pt: {
      title: 'Raízes de Casca e Osso',
      desc: {
        break_curse: 'Purifique os três totens de osso ao norte com Svarog [Q] ou golpe pesado.',
        find_sister: 'Quebre os três totens que alimentam o pântano para enfraquecer o Leshy.',
        pay_debt: 'Derrube os três totens de sangue [Q] e colete a prata.',
      },
    },
    it: {
      title: 'Radici di Corteccia e Ossa',
      desc: {
        break_curse: 'Purifica i tre totem d’ossa a nord con Svarog [Q] o colpo pesante.',
        find_sister: 'Spezza i tre totem che nutrono la palude per togliere lo scudo al Leshy.',
        pay_debt: 'Abbatti i tre totem di sangue [Q] per spezzarne l’armatura.',
      },
    },
    zh: {
      title: '皮骨盘根',
      desc: {
        break_curse: '用斯瓦罗格 [Q] 或重击清除神龛北方的三座白骨图腾。',
        find_sister: '摧毁滋养沼泽的三座白骨图腾，破除林精的活木护盾。',
        pay_debt: '推倒三座血祭图腾 [Q]，剥除林精护甲并夺取赏银。',
      },
    },
    ja: {
      title: '樹皮と骨の根',
      desc: {
        break_curse: '聖域の北にある三つの骨のトーテムをスヴァローグ [Q] か強撃で浄化せよ。',
        find_sister: '沼を養う三つのトーテムを砕き、レーシィの樹皮の盾を剥げ。',
        pay_debt: '三つの血のトーテムを倒し [Q]、鎧を砕いて銀を得よ。',
      },
    },
    vi: {
      title: 'Rễ Vỏ Cây Và Xương',
      desc: {
        break_curse: 'Thanh tẩy ba vật tổ xương phía bắc bằng Svarog [Q] hoặc đòn chém mạnh.',
        find_sister: 'Phá ba vật tổ nuôi đầm lầy để tước khiên vỏ cây của Leshy.',
        pay_debt: 'Quật ngã ba vật tổ máu [Q] để phá giáp Leshy.',
      },
    },
    ar: {
      title: 'جذور اللحاء والعظم',
      desc: {
        break_curse: 'طهّر الطواطم العظمية الثلاثة شمال المزار بسفاروغ [Q] أو ضربة ثقيلة.',
        find_sister: 'حطّم الطواطم الثلاثة لتجريد ليشي من درع اللحاء.',
        pay_debt: 'أسقط طواطم الدم الثلاثة [Q] لنزع دروعه وجمع الفضة.',
      },
    },
    fa: {
      title: 'ریشه‌های پوست و استخوان',
      desc: {
        break_curse: 'سه توتم استخوانی شمال معبد را با اسواروگ [Q] یا ضربه سنگین نابود کن.',
        find_sister: 'سه توتم تغذیه‌کننده باتلاق را بشکن تا سپر پوسته‌ای لشی بیفتد.',
        pay_debt: 'سه توتم خونین [Q] را بینداز تا زره لشی بشکند.',
      },
    },
    elv: {
      title: 'Thûn Rîf & Asc',
      desc: {
        break_curse: 'Raco i-nel tharad forod na Svarog [Q] egor maeth beleg.',
        find_sister: 'Critho i-nel tharad an dîn thand Taur-Hîr.',
        pay_debt: 'Dago i-nel tharad [Q] an celeb.',
      },
    },
    orc: {
      title: 'SMASH DA BONE TOTEMS',
      desc: {
        break_curse: 'BURN OR SMASH DA THREE BONE TOTEMS NORTH WITH [Q] OR HEAVY CHOP!',
        find_sister: 'BREAK DA THREE TOTEMS TO STRIP TREE-BOSS BARK SHIELD!',
        pay_debt: 'TOPLE DA THREE BLOOD TOTEMS [Q] FER LOOT!',
      },
    },
  },
  leshy_stand: {
    en: {
      title: 'Heart of Gloamwood',
      desc: {
        break_curse: 'Strike down or parley with [E] the Ancient Leshy in the northern mire.',
        find_sister: 'Confront the Ancient Leshy guarding the barrow—by blade or [E] parley.',
        pay_debt: 'Defeat the Ancient Leshy or strike a [E] mire truce to claim his antlers.',
      },
    },
    ru: {
      title: 'Сердце Лихолесья',
      desc: {
        break_curse: 'Сразите Древнего Лешего на северной поляне — или договоритесь с ним [E] до первого удара.',
        find_sister: 'Одолейте Древнего Лешего у кургана боем или заключите перемирие [E].',
        pay_debt: 'Добудьте рога Древнего Лешего в бою или через торг с духом леса [E].',
      },
    },
    uk: {
      title: 'Серце Лихолісся',
      desc: {
        break_curse: 'Здолайте Прадавнього Лісовика на північній галявині боєм або перемовами [E].',
        find_sister: 'Подолайте Лісовика біля кургану силою чи перемир’ям [E].',
        pay_debt: 'Здобудьте роги Лісовика в бою або через угоду [E].',
      },
    },
    pl: {
      title: 'Serce Licholesia',
      desc: {
        break_curse: 'Pokonaj Pradawnego Leszego na północy — lub pertraktuj [E], nim padnie pierwszy cios.',
        find_sister: 'Staw czoła Leszemu strzegącemu kurhanu ostrzem lub rozmową [E].',
        pay_debt: 'Zdobądź poroże Leszego walką albo rozejmem [E].',
      },
    },
    fr: {
      title: 'Cœur du Bois Maudit',
      desc: {
        break_curse: 'Abats l’Ancien Lechy au nord ou parlemente [E] avant le combat.',
        find_sister: 'Affronte l’Ancien Lechy du tumulus par la lame ou la trêve [E].',
        pay_debt: 'Obtiens les bois de l’Ancien Lechy par combat ou pacte [E].',
      },
    },
    de: {
      title: 'Herz des Finsterwalds',
      desc: {
        break_curse: 'Besiege den Uralten Leszy im Nordmoor — oder verhandle [E] vor dem ersten Hieb.',
        find_sister: 'Stelle dich dem Leszy am Hügelgrab mit Klinge oder Frieden [E].',
        pay_debt: 'Erringe das Geweih des Leszy durch Kampf oder Pakt [E].',
      },
    },
    es: {
      title: 'Corazón del Bosque Sombrío',
      desc: {
        break_curse: 'Derrota al Antiguo Leshy en el pantano norte o parlamenta [E] antes de atacar.',
        find_sister: 'Enfrenta al Antiguo Leshy con espada o tregua [E].',
        pay_debt: 'Consigue su cornamenta por combate o pacto [E].',
      },
    },
    pt: {
      title: 'Coração da Floresta Negra',
      desc: {
        break_curse: 'Abata o Leshy Ancião no pântano norte ou negocie [E] antes de atacar.',
        find_sister: 'Enfrente o Leshy Ancião com aço ou trégua [E].',
        pay_debt: 'Conquiste os chifres em batalha ou acordo [E].',
      },
    },
    it: {
      title: 'Cuore della Selva Oscura',
      desc: {
        break_curse: 'Abbatti l’Antico Leshy nella palude a nord o tratta [E] prima di colpire.',
        find_sister: 'Affronta l’Antico Leshy con la lama o la tregua [E].',
        pay_debt: 'Ottieni le corna con la lotta o con l’accordo [E].',
      },
    },
    zh: {
      title: '凶林之心',
      desc: {
        break_curse: '击败北方沼泽的太古林精，或在动武前与其议和 [E]。',
        find_sister: '迎战或议和 [E] 越过守卫古冢的太古林精。',
        pay_debt: '以利剑或休战契约 [E] 取得太古林精之角。',
      },
    },
    ja: {
      title: 'リホレシエの心臓',
      desc: {
        break_curse: '北の沼で古のレーシィを討つか、斬りかかる前に交渉 [E] せよ。',
        find_sister: '古墳を守るレーシィと刃か和議 [E] で対峙せよ。',
        pay_debt: '戦いか休戦 [E] によってレーシィの角を手に入れろ。',
      },
    },
    vi: {
      title: 'Trái Tim Rừng Hắc Ám',
      desc: {
        break_curse: 'Hạ Cổ Thần Leshy ở đầm bắc hoặc thương lượng [E] trước khi ra đòn.',
        find_sister: 'Đối mặt Cổ Thần Leshy bằng kiếm hoặc hòa ước [E].',
        pay_debt: 'Đoạt cặp sừng qua giao chiến hoặc giao kèo [E].',
      },
    },
    ar: {
      title: 'قلب غابة الظلال',
      desc: {
        break_curse: 'اهزم ليشي القديم في المستنقع الشمالي أو تفاوض [E] قبل القتال.',
        find_sister: 'واجه ليشي الحارس بالسيف أو بهدنة [E].',
        pay_debt: 'احصل على قرونه بالقتال أو بالصلح [E].',
      },
    },
    fa: {
      title: 'قلب جنگل نفرین‌شده',
      desc: {
        break_curse: 'لشی باستانی را در باتلاق شمالی شکست بده یا پیش از حمله با او گفت‌وگو [E] کن.',
        find_sister: 'با شمشیر یا صلح [E] از لشی نگهبان گورپشته بگذر.',
        pay_debt: 'شاخ‌های لشی را در نبرد یا پیمان [E] به دست آور.',
      },
    },
    elv: {
      title: 'Ind Taur-Nú-Duin',
      desc: {
        break_curse: 'Dago Taur-Hîr Orchal egor pedo sídh [E].',
        find_sister: 'Maetho egor teitho sídh [E] na Taur-Hîr.',
        pay_debt: 'Mabo rîf Taur-Hîr na auth egor gweth [E].',
      },
    },
    orc: {
      title: 'HEART OF DA DARK WOOD',
      desc: {
        break_curse: 'KRUMP DA BIG TREE-BOSS OR TALK TRUCE [E] FIRST!',
        find_sister: 'GET PAST DA TREE-BOSS BY CHOPPA OR PARLEY [E]!',
        pay_debt: 'CLAIM TREE-BOSS HORNS BY FIGHT OR DEAL [E]!',
      },
    },
  },
  flooded_barrow: {
    en: {
      title: 'Flooded Barrow',
      desc: {
        break_curse: 'Lower the channel Dam, light Barrow Runes 1→2→3, burn the Root Effigy at the barrow steps, and defeat the Barrow Sovereign.',
        find_sister: 'Drain the Timber Dam, unseal Barrow Runes 1→2→3, claim her Silver Ribbon, and vanquish the Barrow Sovereign.',
        pay_debt: 'Open the Dam sluice, align Barrow Runes 1→2→3, seize the Guild Ledger, and slay the Barrow Sovereign.',
      },
    },
    ru: {
      title: 'Затопленный курган',
      desc: {
        break_curse: 'Спустите плотину у ручья, зажгите руны кургана 1→2→3, сожгите клеймо у ступеней и сразите Стража Кургана.',
        find_sister: 'Откройте шлюз плотины, разгадайте руны 1→2→3, заберите серебряную ленту и победите Стража Кургана.',
        pay_debt: 'Спустите плотину, активируйте руны 1→2→3, верните долговую книгу и одолейте Стража Кургана.',
      },
    },
    uk: {
      title: 'Затоплений курган',
      desc: {
        break_curse: 'Спустіть греблю, запаліть руни кургану 1→2→3, спаліть тавро біля сходів і здолайте Вартового Кургану.',
        find_sister: 'Відкрийте шлюз греблі, розгадайте руни 1→2→3, заберіть срібну стрічку й перемоги Вартового Кургану.',
        pay_debt: 'Спустіть греблю, складіть руни 1→2→3, заберіть боргову книгу й здолайте Вартового Кургану.',
      },
    },
    pl: {
      title: 'Zalany Kurhan',
      desc: {
        break_curse: 'Opuść jaz tamy, zapal runy kurhanu 1→2→3, spal znamię na schodach i pokonaj Władcę Kurhanu.',
        find_sister: 'Osuś tamę, ułóż runy 1→2→3, odzyskaj srebrną wstążkę i zwycięż Władcę Kurhanu.',
        pay_debt: 'Otwórz śluzę tamy, ułóż runy 1→2→3, zabierz księgę długów i zgładź Władcę Kurhanu.',
      },
    },
    fr: {
      title: 'Le Tumulus Inondé',
      desc: {
        break_curse: 'Abaisse le barrage, allume les runes 1→2→3, brûle l’effigie et vaincs le Souverain du Tumulus.',
        find_sister: 'Draine le barrage, aligne les runes 1→2→3, reprends son ruban d’argent et terrasse le Souverain.',
        pay_debt: 'Ouvre la vanne, active les runes 1→2→3, récupère le registre et abats le Souverain.',
      },
    },
    de: {
      title: 'Überflutetes Hügelgrab',
      desc: {
        break_curse: 'Senke das Wehr, entzünde Runen 1→2→3, verbrenne das Wurzelmal und besiege den Grabherrn.',
        find_sister: 'Entwässere den Damm, löse Runen 1→2→3, birg ihr Silberband und bezwinge den Grabherrn.',
        pay_debt: 'Öffne das Wehr, aktiviere Runen 1→2→3, sichere das Schuldbuch und töte den Grabherrn.',
      },
    },
    es: {
      title: 'Túmulo Inundado',
      desc: {
        break_curse: 'Baja la presa, enciende las runas 1→2→3, quema la efigie y vence al Soberano del Túmulo.',
        find_sister: 'Drena la presa, alinea las runas 1→2→3, recupera su cinta plateada y derrota al Soberano.',
        pay_debt: 'Abre la compuerta, activa las runas 1→2→3, recobra el libro y abate al Soberano.',
      },
    },
    pt: {
      title: 'Túmulo Alagado',
      desc: {
        break_curse: 'Baixe a represa, acenda as runas 1→2→3, queime a efígie e vença o Soberano do Túmulo.',
        find_sister: 'Drene a represa, resolva as runas 1→2→3, recupere a fita de prata e derrote o Soberano.',
        pay_debt: 'Abra a comporta, alinhe as runas 1→2→3, tome o livro-razão e mate o Soberano.',
      },
    },
    it: {
      title: 'Tumulo Sommerso',
      desc: {
        break_curse: 'Abbassa la diga, accendi le rune 1→2→3, brucia l’effigie e sconfiggi il Sovrano del Tumulo.',
        find_sister: 'Drena la diga, allinea le rune 1→2→3, riprendi il nastro d’argento e abbatti il Sovrano.',
        pay_debt: 'Apri la chiusa, attiva le rune 1→2→3, recupera il registro e uccidi il Sovrano.',
      },
    },
    zh: {
      title: '水淹古冢',
      desc: {
        break_curse: '放下水坝闸门，按 1→2→3 顺序点亮古冢符文，焚毁石阶咒印并击败古冢主宰。',
        find_sister: '排干木坝积水，按 1→2→3 点亮符文，取回妹妹的银丝带并斩杀古冢主宰。',
        pay_debt: '开启水闸，按 1→2→3 激活符文，夺回公会账簿并讨伐古冢主宰。',
      },
    },
    ja: {
      title: '水没した古墳',
      desc: {
        break_curse: '堰を開放し、古墳のルーンを 1→2→3 順に灯し、石段の烙印を焼き払って古墳の主を討て。',
        find_sister: '堰を排水し、ルーンを 1→2→3 で解き、銀のリボンを回収して古墳の主を倒せ。',
        pay_debt: '水門を開け、ルーンを 1→2→3 で起動し、台帳を取り戻して古墳の主を討て。',
      },
    },
    vi: {
      title: 'Gò Mộ Ngập Nước',
      desc: {
        break_curse: 'Hạ đập gỗ, thắp cổ ngữ 1→2→3, đốt hình nộm rễ cây và hạ Chúa Tể Gò Mộ.',
        find_sister: 'Xả nước đập, giải cổ ngữ 1→2→3, thu hồi dải ruy-băng bạc và đánh bại Chúa Tể Gò Mộ.',
        pay_debt: 'Mở cửa đập, kích hoạt cổ ngữ 1→2→3, đoạt lại sổ nợ và diệt Chúa Tể Gò Mộ.',
      },
    },
    ar: {
      title: 'التلّ المغمور',
      desc: {
        break_curse: 'افتح السدّ، أشعل الرون 1→2→3، أحرق التميمة واهزم سيّد التلّ.',
        find_sister: 'صرّف مياه السدّ، فكّ الرون 1→2→3، استعد شريطها الفضي واهزم سيّد التلّ.',
        pay_debt: 'افتح بوابة السدّ، فعّل الرون 1→2→3، استرجع السجلّ واقتل سيّد التلّ.',
      },
    },
    fa: {
      title: 'گورپشته غرق‌شده',
      desc: {
        break_curse: 'سد را باز کن، رون‌های ۱←۲←۳ را روشن کن، داغ ریشه را بسوزان و فرمانروای گور را شکست بده.',
        find_sister: 'آب سد را خالی کن، رون‌های ۱←۲←۳ را بگشا، روبان نقره‌ای را بردار و فرمانروای گور را بزن.',
        pay_debt: 'دریچه سد را بگشا، رون‌های ۱←۲←۳ را بچین، دفتر بدهی را بردار و فرمانروای گور را بکش.',
      },
    },
    elv: {
      title: 'I-Haudh Nîn',
      desc: {
        break_curse: 'Dadhro i-nand, calad teith 1→2→3, lacho thûn-teith ar dago Hîr-Haudh.',
        find_sister: 'Partho i-nand, edro teith 1→2→3, mabo rîf celeb ar dago Hîr-Haudh.',
        pay_debt: 'Edro i-fennas, calad teith 1→2→3, mabo parth ar dago Hîr-Haudh.',
      },
    },
    orc: {
      title: 'DA FLOODED MOUND',
      desc: {
        break_curse: 'DROP DA DAM, LIGHT RUNES 1→2→3, BURN DA BRAND ON DA STEPS AN’ KRUMP DA BARROW BOSS!',
        find_sister: 'DRAIN DA DAM, LIGHT RUNES 1→2→3, GRAB HER RIBBON AN’ KRUMP DA BARROW BOSS!',
        pay_debt: 'OPEN DA DAM, LIGHT RUNES 1→2→3, LOOT DA LEDGER AN’ KRUMP DA BARROW BOSS!',
      },
    },
  },
};

const ECHO_LOCALIZED: Record<string, Record<LanguageCode, { title: string; line: string }>> = {
  trk_1: {
    en: { title: 'ECHO AT THE FORD', line: '“Hush, child... Elder Miroslav swore the winter pact would spare our hearth.”' },
    ru: { title: 'ЭХО У БРОДА', line: '«Тише, сынок... староста клялся, что зимний обет спасёт нашу хату...»' },
    uk: { title: 'ВІДЛУННЯ БІЛЯ БРОДУ', line: '«Тихше, синку... староста присягався, що зимовий обіт врятує нашу хату...»' },
    pl: { title: 'ECHO U BRODU', line: '„Cicho, dziecko... sołtys przysięgał, że zimowy pakt ocali naszą chatę...”' },
    fr: { title: 'ÉCHO DU GUÉ', line: '« Chut, mon enfant... l’ancien Miroslav jurait que le pacte épargnerait notre foyer. »' },
    de: { title: 'ECHO AN DER FURT', line: '„Still, Kind... Miroslav schwor, der Winterpakt werde unseren Herd verschonen.“' },
    es: { title: 'ECO EN EL VADO', line: '“Calla, pequeño... Miroslav juró que el pacto de invierno salvaría nuestro hogar.”' },
    pt: { title: 'ECO NO VAU', line: '“Quieto, filho... Miroslav jurou que o pacto de inverno pouparia nosso lar.”' },
    it: { title: 'ECO AL GUADO', line: '“Taci, piccolo... Miroslav giurò che il patto d’inverno avrebbe risparmiato la casa.”' },
    zh: { title: '浅滩回响', line: '“嘘，孩子……长老米罗斯拉夫曾发誓寒冬契约会保住我们的炉火。”' },
    ja: { title: '浅瀬の残響', line: '「静かに、坊や……ミロスラフ長老は冬の契りが我らの炉を守ると誓ったのだ……」' },
    vi: { title: 'VỌNG ÂM BẾN CẠN', line: '“Suỵt, con yêu... trưởng làng Miroslav từng thề khế ước mùa đông sẽ giữ ấm bếp nhà.”' },
    ar: { title: 'صدى عند المخاضة', line: '«صه يا بني... أقسم الشيخ ميروسلاف أن عهد الشتاء سيحفظ موقدنا.»' },
    fa: { title: 'پژواک کنار گدار', line: '«هیس، پسرم... میروسلاو سوگند خورد پیمان زمستان اجاق ما را نگه می‌دارد.»' },
    elv: { title: 'LÁM MI ATHRAD', line: '«Dînen, hîn... Miroslav gwethas i-rhîw beria mar men.»' },
    orc: { title: 'ECHO AT DA FORD', line: '“HUSH LIL ONE... CHIEF SWORE DA DEAL WOULD SAVE OUR HUTS!”' },
  },
  trk_2: {
    en: { title: 'ECHO OF THE BLOOD OATH', line: '“Blood on Zbruch stone. The Leshy bound this pact in three cursed totems.”' },
    ru: { title: 'ЭХО КРОВАВОЙ КЛЯТВЫ', line: '«Кровь на камне Збруча. Леший скрепил клятву тремя проклятыми тотемами.»' },
    uk: { title: 'ВІДЛУННЯ КРИВАВОЇ КЛЯТВИ', line: '«Кров на камені Збруча. Лісовик скріпив клятву трьома проклятими тотемами.»' },
    pl: { title: 'ECHO KRWAWEJ PRZYSIĘGI', line: '„Krew na kamieniu Zbrucza. Leszy związał pakt trzema przeklętymi totemami.”' },
    fr: { title: 'ÉCHO DU SERMENT DE SANG', line: '« Du sang sur Zbroutch. Le Lechy a lié ce pacte à trois totems maudits. »' },
    de: { title: 'ECHO DES BLUTBUNDS', line: '„Blut am Sbrutsch-Stein. Der Leszy band den Pakt an drei verfluchte Totems.“' },
    es: { title: 'ECO DEL PACTO DE SANGRE', line: '“Sangre en Zbruch. El Leshy ató este juramento con tres tótems malditos.”' },
    pt: { title: 'ECO DO PACTO DE SANGUE', line: '“Sangue na pedra de Zbruch. O Leshy selou este pacto em três totens amaldiçoados.”' },
    it: { title: 'ECO DEL PATTO DI SANGRE', line: '“Sangue su Zbruch. Il Leshy legò il patto a tre totem maledetti.”' },
    zh: { title: '血誓回响', line: '“兹布鲁奇石碑染血。林精以三座诅咒图腾锁住了这桩誓约。”' },
    ja: { title: '血の誓いの残響', line: '「ズブルチの石に血が。レーシィはこの誓約を三つの呪いのトーテムに縛り付けた。」' },
    vi: { title: 'VỌNG ÂM LỜI THỀ MÁU', line: '“Máu trên đá Zbruch. Leshy đã buộc lời thề bằng ba vật tổ nguyền rủa.”' },
    ar: { title: 'صدى عهد الدم', line: '«دم على حجر زبروتش. ربط ليشي هذا العهد بثلاثة طواطم ملعونة.»' },
    fa: { title: 'پژواک پیمان خون', line: '«خون بر سنگ زبروچ. لشی این پیمان را با سه توتم نفرین‌شده بست.»' },
    elv: { title: 'LÁM GWETH-SEREG', line: '«Sereg or Zbruch. Taur-Hîr gwannas na nel tharad.»' },
    orc: { title: 'BLOOD-OATH ECHO', line: '“BLOOD ON ZBRUCH ROCK! TREE-BOSS BOUND IT WITH THREE CURSED TOTEMS!”' },
  },
  trk_3: {
    en: { title: 'ECHO AT THE BARROW', line: '“Shatter the three totems with Svarog flame or steel, lest ancient bark turn every blade!”' },
    ru: { title: 'ЭХО У КУРГАНА', line: '«Сокруши три тотема пламенем Сварога или силой, иначе древняя кора не пустит клинок!»' },
    uk: { title: 'ВІДЛУННЯ БІЛЯ КУРГАНУ', line: '«Розбий три тотеми полум’ям Сварога чи силою, інакше прадавня кора не пустить клинок!»' },
    pl: { title: 'ECHO PRZY KURHANIE', line: '„Roztrzaskaj trzy totemy ogniem Swaroga lub stalą, inaczej pradawna kora odbije każde ostrze!”' },
    fr: { title: 'ÉCHO DU TUMULUS', line: '« Brise les trois totems par la flamme de Svarog ou l’acier, ou son écorce repoussera toute lame ! »' },
    de: { title: 'ECHO AM HÜGELGRAB', line: '„Zerschmettere die drei Totems mit Swarog-Feuer oder Stahl, sonst wehrt seine Rinde jede Klinge ab!“' },
    es: { title: 'ECO EN EL TÚMULO', line: '“Destroza los tres tótems con fuego de Svarog o acero, o la corteza antigua desviará toda hoja.”' },
    pt: { title: 'ECO NO TÚMULO', line: '“Estilhace os três totens com fogo de Svarog ou aço, ou a casca antiga deterá toda lâmina!”' },
    it: { title: 'ECO AL TUMULO', line: '“Frantuma i tre totem col fuoco di Svarog o l’acciaio, o la corteccia respingerà ogni lama!”' },
    zh: { title: '古冢回响', line: '“用斯瓦罗格烈焰或利刃击碎三座图腾，否则千年古树皮会格开一切刀锋！”' },
    ja: { title: '古墳の残響', line: '「スヴァローグの炎か鋼で三つのトーテムを砕け。さもなくば古の樹皮があらゆる刃を弾く！」' },
    vi: { title: 'VỌNG ÂM NƠI GÒ MỘ', line: '“Phá nát ba vật tổ bằng lửa Svarog hoặc thép, nếu không lớp vỏ cổ thụ sẽ gạt mọi lưỡi kiếm!”' },
    ar: { title: 'صدى عند التلّ', line: '«حطّم الطواطم الثلاثة بشعلة سفاروغ أو الفولاذ، وإلا فسيصدّ اللحاء العتيق كل نصل!»' },
    fa: { title: 'پژواک کنار گورپشته', line: '«سه توتم را با شعله اسواروگ یا فولاد بشکن، وگرنه پوست کهن هر تیغی را برمی‌گرداند!»' },
    elv: { title: 'LÁM MI HAUDH', line: '«Raco i-nel tharad na Svarog egor ang, ede rîf dîn dortha il-megil!»' },
    orc: { title: 'BARROW ECHO', line: '“SMASH DA THREE TOTEMS WITH FIRE OR STEEL, OR HIS BARK TURNS EVERY CHOPPA!”' },
  },
};

const LORE_LOCALIZED: Record<string, Record<LanguageCode, { title: string; body: string }>> = {
  lore_ford: {
    en: {
      title: 'Birchbark Scroll: Elder’s Ledger',
      body: '“Three measures of bog-silver for three mild winters. Whoever asks after the drowned guildsman shall receive the wolf’s blade.”',
    },
    ru: {
      title: 'Берестяная грамота: Счёт старосты',
      body: '«Три меры болотного серебра за три мягкие зимы. Кто спросит об утонувшем побратиме — того встретит волчья сталь.»',
    },
    uk: {
      title: 'Берестяна грамота: Лік старости',
      body: '«Три міри болотного срібла за три м’які зими. Хто спитає про потонулого побратима — того стріне вовча сталь.»',
    },
    pl: {
      title: 'Zwój Brzozowy: Rachunek Sołtysa',
      body: '„Trzy miary bagiennego srebra za trzy łagodne zimy. Kto spyta o utopionego brata, tego spotka wilcza stal.”',
    },
    fr: {
      title: 'Écorce de Bouleau : Livre de l’Ancien',
      body: '« Trois mesures d’argent des marais pour trois hivers doux. Qui s’enquiert du compagnon noyé goûtera l’acier du loup. »',
    },
    de: {
      title: 'Birkenrinde: Schuldbuch des Ältesten',
      body: '„Drei Maß Moorsilber für drei milde Winter. Wer nach dem ertrunkenen Gefährten fragt, empfängt die Wolfsklinge.“',
    },
    es: {
      title: 'Pergamino de Abedul: Registro del Anciano',
      body: '“Tres medidas de plata de ciénaga por tres inviernos suaves. Quien pregunte por el hermano ahogado recibirá acero de lobo.”',
    },
    pt: {
      title: 'Casca de Bétula: Livro do Ancião',
      body: '“Três medidas de prata do brejo por três invernos brandos. Quem perguntar pelo irmão afogado encontrará aço do lobo.”',
    },
    it: {
      title: 'Corteccia di Betulla: Registro dell’Anziano',
      body: '“Tre misure d’argento di palude per tre inverni miti. Chi chiederà del confratello annegato avrà la lama del lupo.”',
    },
    zh: {
      title: '桦皮卷轴：长老账簿',
      body: '“三份沼银换三个暖冬。凡打听溺死同袍下落者，皆以狼刃相迎。”',
    },
    ja: {
      title: '白樺の書：長老の台帳',
      body: '「穏やかな三つの冬と引き換えに沼銀三升。溺れた盟友の行方を問う者には狼の刃を。」',
    },
    vi: {
      title: 'Cuộn Vỏ Bạch Dương: Sổ Trưởng Làng',
      body: '“Ba đấu bạc đầm lầy đổi ba mùa đông êm ả. Kẻ nào hỏi thăm huynh đệ chết đuối sẽ lãnh lưỡi thép sói.”',
    },
    ar: {
      title: 'مخطوطة البتولا: سجلّ الشيخ',
      body: '«ثلاثة مكاييل من فضة المستنقع لثلاثة شتاءات دافئة. ومن يسأل عن الرفيق الغريق يلاقي نصل الذئب.»',
    },
    fa: {
      title: 'طومار توس: دفتر ریش‌سفید',
      body: '«سه پیمانه نقره باتلاق برای سه زمستان ملایم. هر که سراغ همرزم غرق‌شده را بگیرد، تیغه گرگ را خواهد چشید.»',
    },
    elv: {
      title: 'Brethil-Parth: Nóta Anár',
      body: '«Nel celeb-nîn an nel rhîw-mîr. Man peda i-muindor nînen cenia megil draug.»',
    },
    orc: {
      title: 'BARK-SCROLL: CHIEF’S SCORE',
      body: '“THREE POTS BOG-SILVER FER THREE SOFT WINTERS. ANYONE ASKIN’ ABOUT DA DROWNED MATE GETS STABBED.”',
    },
  },
  lore_zbruch: {
    en: {
      title: 'Runestone: Oath of Zbruch',
      body: '“Where four faces watch the creek, Svarog’s spark awakens the three bronze braziers and weakens Nav’s hold upon living flesh.”',
    },
    ru: {
      title: 'Рунный камень: Обет Збруча',
      body: '«Где четыре лика глядят на ручей, искра Сварога пробуждает три бронзовые чаши и ослабляет хватку Нави.»',
    },
    uk: {
      title: 'Рунний камінь: Обіт Збруча',
      body: '«Де чотири лики дивляться на струмок, іскра Сварога пробуджує три бронзові чаші й послаблює хватку Наві.»',
    },
    pl: {
      title: 'Kamień Runiczny: Przysięga Zbrucza',
      body: '„Gdzie cztery oblicza patrzą na strumień, iskra Swaroga budzi trzy brązowe znicze i kruszy uścisk Nawi.”',
    },
    fr: {
      title: 'Pierre Runique : Serment de Zbroutch',
      body: '« Là où quatre visages veillent sur le ruisseau, l’étincelle de Svarog éveille les trois braseros de bronze contre Nav. »',
    },
    de: {
      title: 'Runenstein: Schwur von Sbrutsch',
      body: '„Wo vier Antlitze den Bach hüten, weckt Swarogs Funke die drei Bronzeschalen und bricht den Griff der Naw.“',
    },
    es: {
      title: 'Piedra Rúnica: Pacto de Zbruch',
      body: '“Donde cuatro rostros vigilan el arroyo, la chispa de Svarog despierta los tres braseros y debilita a Nav.”',
    },
    pt: {
      title: 'Pedra Rúnica: Juramento de Zbruch',
      body: '“Onde quatro faces vigiam o riacho, a faísca de Svarog desperta os três braseiros e enfraquece Nav.”',
    },
    it: {
      title: 'Pietra Runica: Giuramento di Zbruch',
      body: '“Dove quattro volti osservano il ruscello, la scintilla di Svarog desta i tre bracieri contro Nav.”',
    },
    zh: {
      title: '符文石碑：兹布鲁奇誓言',
      body: '“四面神像俯瞰溪流之处，斯瓦罗格之火将唤醒三座青铜火盆，削弱幽冥对活肉的束缚。”',
    },
    ja: {
      title: 'ルーン石碑：ズブルチの誓い',
      body: '「四つの顔が小川を見守る地にて、スヴァローグの火花は三つの青銅の火鉢を覚まし、ナヴィの呪縛を弱める。」',
    },
    vi: {
      title: 'Bia Cổ Ngữ: Lời Thề Zbruch',
      body: '“Nơi bốn gương mặt dõi theo dòng suối, tia lửa Svarog đánh thức ba lò đồng và làm suy yếu ách Nav.”',
    },
    ar: {
      title: 'حجر الرون: عهد زبروتش',
      body: '«حيث تراقب الوجوه الأربعة الجدول، توقظ شرارة سفاروغ المواقد البرونزية الثلاثة وتضعف قبضة ناف.»',
    },
    fa: {
      title: 'سنگ‌نوشته: پیمان زبروچ',
      body: '«آنجا که چهار چهره به جویبار می‌نگرند، اخگر اسواروگ سه آتشدان برنزی را بیدار و پنجه ناو را سست می‌کند.»',
    },
    elv: {
      title: 'Gond-Teith: Gweth Zbruch',
      body: '«Ia canth thîr tírar sír, tint Svarog cuina nel naur ar dortha Morgul.»',
    },
    orc: {
      title: 'RUNE-ROCK: ZBRUCH OATH',
      body: '“WHERE FOUR FACES STARE AT DA CREEK, SVAROG SPARKS LIGHT THREE POTS AN’ WEAKEN DARK MAGIC!”',
    },
  },
  lore_barrow: {
    en: {
      title: 'Carved Post: Flooded Barrow Lament',
      body: '“I tied my silver ribbon to the alder root and carried the torch north. Should my brother follow, break the three bone totems first.”',
    },
    ru: {
      title: 'Резной столб: Плач у кургана',
      body: '«Я повязала серебряную ленту на корень ольхи и понесла факел на север. Коли брат пойдёт следом — сперва разбей три костяных тотема.»',
    },
    uk: {
      title: 'Різьблений стовп: Плач біля кургану',
      body: '«Я пов’язала срібну стрічку на корінь вільхи й понесла смолоскип на північ. Як брат піде слідом — спершу розбий три кістяні тотеми.»',
    },
    pl: {
      title: 'Rzeźbiony Słup: Lament pod Kurhanem',
      body: '„Zawiązałam srebrną wstążkę na korzeniu olchy i poniosłam pochodnię na północ. Jeśli brat ruszy śladem, najpierw rozbij trzy totemy.”',
    },
    fr: {
      title: 'Pilier Gravé : Plainte du Tumulus',
      body: '« J’ai noué mon ruban d’argent à l’aulne et porté la torche au nord. Si mon frère me suit, qu’il brise d’abord les trois totems d’os. »',
    },
    de: {
      title: 'Schnitzpfahl: Klage am Hügelgrab',
      body: '„Ich band mein Silberband an die Erlenwurzel und trug die Fackel nach Norden. Folgt mein Bruder, brich erst die drei Knochentotems.“',
    },
    es: {
      title: 'Poste Tallado: Lamento del Túmulo',
      body: '“Até mi cinta de plata a la raíz del aliso y llevé la antorcha al norte. Si mi hermano me sigue, que rompa primero los tres tótems.”',
    },
    pt: {
      title: 'Poste Entalhado: Lamento do Túmulo',
      body: '“Amarrrei minha fita de prata na raiz do amieiro e levei a tocha ao norte. Se meu irmão vier atrás, quebre primeiro os três totens.”',
    },
    it: {
      title: 'Palo Intagliato: Lamento del Tumulo',
      body: '“Legai il mio nastro d’argento alla radice d’ontano portando la torcia a nord. Se mio fratello mi segue, spezzi prima i tre totem.”',
    },
    zh: {
      title: '刻木桩：水冢悲歌',
      body: '“我把银丝带系在桤树根上，举火把向北走去。若兄长追来，切记先砸碎那三座白骨图腾。”',
    },
    ja: {
      title: '刻まれた柱：水没古墳の嘆き',
      body: '「ハンノキの根に銀のリボンを結び、松明を掲げて北へ向かった。兄が追うなら、まず三つの骨のトーテムを砕いて。」',
    },
    vi: {
      title: 'Cột Khắc: Khúc Ai Oán Gò Ngập',
      body: '“Em buộc dải ruy-băng bạc vào rễ cây tống quán sủ rồi cầm đuốc lên bắc. Nếu anh trai theo sau, hãy đập ba vật tổ xương trước.”',
    },
    ar: {
      title: 'عمود منحوت: رثاء التلّ المغمور',
      body: '«ربطت شريطي الفضي بجذر الشجرة وحملت المشعل شمالاً. إن لحقني أخي، فليحطم الطواطم العظمية الثلاثة أولاً.»',
    },
    fa: {
      title: 'ستون کنده‌کاری: سوگ گورپشته',
      body: '«روبان نقره‌ای‌ام را به ریشه توسکا بستم و مشعل به دست شمال رفتم. اگر برادرم آمد، اول سه توتم استخوانی را بشکند.»',
    },
    elv: {
      title: 'Tham-Teith: Nîr i-Haudh',
      body: '«Nodas rîf celeb na thûn ar colas naur forod. Ede tôr apha, raco nel tharad asc.»',
    },
    orc: {
      title: 'CARVED POST: MOUND CRY',
      body: '“TIED MY SILVER RIBBON TO DA ROOT AN’ TOOK TORCH NORTH. IF BROTHER FOLLOWS, SMASH THREE BONE TOTEMS FIRST!”',
    },
  },
  lore_waystone_mire: {
    en: {
      title: 'Waystone Omen: Creek Mist & Drowners',
      body: '“When dusk settles over the reeds, Drowners circle wide and Upyrs hunt in shadow. Coat Silver with Necrophage oil and bait gold telegraphs into Ripostes.”',
    },
    ru: {
      title: 'Путевой камень: Туман и утопцы',
      body: '«Когда сумерки ложатся на камыш, утопцы заходят с флангов, а упыри бьют из тени. Смажь серебро маслом от нечисти и встречай золотые замахи контрударом.»',
    },
    uk: {
      title: 'Дороговказ: Туман і потопельники',
      body: '«Коли сутінки лягають на очерет, потопельники заходять з флангів, а упирі б’ють із тіні. Змасти срібло олією і бий контрударом на золоті замахи.»',
    },
    pl: {
      title: 'Drogowskaz: Mgła i Utopce',
      body: '„Gdy zmierzch spowija trzciny, Utopce okrążają z boków, a Upiory polują w cieniu. Nałóż olej na trupojady na srebro i kontruj złote ataki.”',
    },
    fr: {
      title: 'Borne : Brume & Noyeurs',
      body: '« Au crépuscule, les Noyeurs contournent et les Upyrs chassent dans l’ombre. Enduis l’argent d’huile contre nécrophages et contre les attaques dorées. »',
    },
    de: {
      title: 'Wegstein: Nebel & Ertrunkene',
      body: '„Fällt die Dämmerung aufs Schilf, kreisen Ertrunkene weit aus. Öle dein Silber gegen Nekrophagen und kontere goldene Hiebe.“',
    },
    es: {
      title: 'Hito: Niebla y Sumergidos',
      body: '“Al caer el ocaso, los Sumergidos flanquean y los Upyrs cazan en sombras. Usa plata con aceite necrófago y contragolpea.”',
    },
    pt: {
      title: 'Marco: Névoa e Afogadores',
      body: '“Ao cair do crepúsculo, Afogadores cercam pelos flancos e Upyrs caçam nas sombras. Use óleo necrófago na prata e contra-ataque.”',
    },
    it: {
      title: 'Pietra Miliare: Nebbia e Drowner',
      body: '“Al crepuscolo i Drowner accerchiano e gli Upyr colpiscono nell’ombra. Ungi l’argento contro i necrofagi e para in contrattacco.”',
    },
    zh: {
      title: '路碑预兆：芦雾与水鬼',
      body: '“暮色沉入芦苇时，水鬼绕侧包抄，吸血尸妖暗影潜猎。以食尸鬼油涂抹银剑，诱敌金色蓄力并施展反击。”',
    },
    ja: {
      title: '道標の予兆：葦の霧とドラウナー',
      body: '「黄昏が葦に降りる頃、ドラウナーは側面へ回りウプィリは影から襲う。銀剣に屍食鬼の油を塗り、金色の予備動作をカウンターで返せ。」',
    },
    vi: {
      title: 'Cột Mốc: Sương Suối & Drowner',
      body: '“Khi hoàng hôn phủ kín lau sậy, Drowner đánh tạt sườn còn Upyr rình trong bóng tối. Bôi dầu diệt thây lên kiếm bạc và phản đòn chớp vàng.”',
    },
    ar: {
      title: 'حجر الطريق: الضباب والغرقى',
      body: '«عند حلول الغسق، يلتف الغرقى وتصطاد الأوبير في الظل. ادهن الفضة بزيت آكلي الجيف ورد الهجمات الذهبية.»',
    },
    fa: {
      title: 'سنگ‌راه: مه جویبار و غرق‌شدگان',
      body: '«چون شفق بر نیزار می‌نشیند، غرق‌شدگان از پهلو می‌چرخند. تیغه نقره را روغن مردارخوار بزن و ضربه‌های طلایی را پاسخ بده.»',
    },
    elv: {
      title: 'Gond-Men: Híth & Nîn-Raug',
      body: '«Mi uial, Drowner aphar pen-thîr. Carmegil celeb na naur-oil ar orthoro.»',
    },
    orc: {
      title: 'WAYSTONE: BOG-FOG & DROWNERS',
      body: '“AT DUSK, DROWNERS FLANK WIDE! SLAP CORPSE-OIL ON MOON-CHOPPA AN’ DODGE GOLD SWINGS TO COUNTER!”',
    },
  },
  lore_waystone_barrow: {
    en: {
      title: 'Waystone Omen: Leshy Bark & Midnight',
      body: '“By midnight fog the Ancient Leshy’s bark hardens against cold iron. Scorch his sap with Svarog fire, shatter the bone totems, and cleave with Silver.”',
    },
    ru: {
      title: 'Путевой камень: Кора Лешего и полночь',
      body: '«В полуночном мороке кора Древнего Лешего не боится железа. Жги его живицу пламенем Сварога, круши тотемы и бей серебряным клинком.»',
    },
    uk: {
      title: 'Дороговказ: Кора Лісовика й опівніч',
      body: '«У опівнічному мороці кора Прадавнього Лісовика не боїться заліза. Пали його живицю Сварогом, трощи тотеми й бий сріблом.»',
    },
    pl: {
      title: 'Drogowskaz: Kora Leszego i Północ',
      body: '„O północy kora Leszego twardnieje przed stalą. Wypalaj ją ogniem Swaroga, niszcz totemy i tnij Srebrem.”',
    },
    fr: {
      title: 'Borne : Écorce du Lechy & Minuit',
      body: '« Dans la brume de minuit, l’écorce du Lechy résiste au fer. Brûle-la par Svarog, brise les totems et frappe à l’Argent. »',
    },
    de: {
      title: 'Wegstein: Leszy-Rinde & Mitternacht',
      body: '„Im Mitternachtsnebel härtet die Rinde des Leszy gegen Eisen. Versenge sie mit Swarog, brich Totems und schlage mit Silber zu.“',
    },
    es: {
      title: 'Hito: Corteza de Leshy y Medianoche',
      body: '“Con la niebla nocturna la corteza del Leshy resiste al hierro. Quémala con Svarog, rompe tótems y hiere con Plata.”',
    },
    pt: {
      title: 'Marco: Casca do Leshy e Meia-Noite',
      body: '“Na névoa da meia-noite a casca do Leshy resiste ao ferro. Queime com Svarog, quebre os totens e corte com Prata.”',
    },
    it: {
      title: 'Pietra Miliare: Corteccia e Mezzanotte',
      body: '“Nella nebbia di mezzanotte la corteccia resiste al ferro. Bruciala con Svarog, spezza i totem e colpisci con l’Argento.”',
    },
    zh: {
      title: '路碑预兆：林精坚皮与午夜',
      body: '“午夜浓雾中太古林精的树皮刀枪难入。用斯瓦罗格火灼烧树液，击碎白骨图腾，再以银刃斩落。”',
    },
    ja: {
      title: '道標の予兆：レーシィの樹皮と真夜中',
      body: '「真夜中の霧では古のレーシィの樹皮は鉄を弾く。スヴァローグの炎で樹液を焼き、トーテムを砕き、銀剣で斬り裂け。」',
    },
    vi: {
      title: 'Cột Mốc: Vỏ Leshy & Nửa Đêm',
      body: '“Trong sương nửa đêm, vỏ Leshy cứng như sắt. Thiêu nhựa cây bằng lửa Svarog, phá vật tổ rồi chém bằng Kiếm Bạc.”',
    },
    ar: {
      title: 'حجر الطريق: لحاء ليشي ومنتصف الليل',
      body: '«في ضباب منتصف الليل يقسو لحاء ليشي ضد الحديد. أحرق نسغه بسفاروغ، حطّم الطواطم، واضرب بالفضة.»',
    },
    fa: {
      title: 'سنگ‌راه: پوست لشی و نیمه‌شب',
      body: '«در مه نیمه‌شب پوست لشی در برابر آهن سخت می‌شود. صمغش را با اسواروگ بسوزان، توتم‌ها را بشکن و با نقره بزن.»',
    },
    elv: {
      title: 'Gond-Men: Rîf Taur-Hîr',
      body: '«Mi dûath fuin, rîf Taur-Hîr tharna ang. Lacho na Svarog, raco tharad ar maetho na Celeb.»',
    },
    orc: {
      title: 'WAYSTONE: HARD BARK AT MIDNIGHT',
      body: '“AT BLACK NIGHT TREE-BOSS BARK STOPS IRON! BURN IT WITH SVAROG, SMASH TOTEMS AN’ CHOP WITH MOON-CHOPPA!”',
    },
  },
};

const BESTIARY_LOCALIZED: Record<string, Record<LanguageCode, { name: string; title: string; lore: string; tactic: string }>> = {
  drowner: {
    en: {
      name: 'Mire Drowner',
      title: 'Toad-eyed scavenger of black reeds',
      lore: 'Born from drowned wayfarers dragged beneath peat roots. They circle prey in widening arcs and strike from the flanks when the pack closes in.',
      tactic: 'Silver blade + Necrophage Oil. Snare their flanking dash inside Mara frost sigils.',
    },
    ru: {
      name: 'Утопленник',
      title: 'Трупная тварь чёрных камышей',
      lore: 'Порождение утонувших путников, затянутых корнями в трясину. Утопленники заходят с фланга, стараясь окружить жертву в высокой осоке.',
      tactic: 'Серебряный клинок и масло против трупоедов. Ловите их фланговые выпады в ловушки Мары.',
    },
    uk: {
      name: 'Потопельник',
      title: 'Трупна потвора чорних очеретів',
      lore: 'Породження втоплених мандрівників, затягнутих корінням у багно. Заходять із флангів, оточуючи здобич.',
      tactic: 'Срібний клинок і олія проти трупоїдів. Сповільнюйте випади знаком Мари.',
    },
    pl: {
      name: 'Utopiec',
      title: 'Żabiooki padlinożerca czarnych trzcin',
      lore: 'Powstałe z utopionych wędrowców wciągniętych pod torfowisko. Krążą szeroko i uderzają z flanki.',
      tactic: 'Srebrne ostrze i olej przeciw trupojadom. Zatrzymuj ich szarże pułapką Mary.',
    },
    fr: {
      name: 'Noyeur du Marais',
      title: 'Charognard des roseaux noirs',
      lore: 'Né de voyageurs noyés sous les racines de tourbe. Ils encerclent leur proie et frappent par les flancs.',
      tactic: 'Lame d’argent + Huile nécrophage. Piégez leurs élans dans les sceaux de givre de Mara.',
    },
    de: {
      name: 'Moor-Ertrunkener',
      title: 'Aasfresser im schwarzen Schilf',
      lore: 'Entstanden aus Ertrunkenen im Torfmoor. Sie umkreisen Beute weit und greifen von den Flanken an.',
      tactic: 'Silberklinge + Nekrophagenöl. Fange ihre Flankenstöße im Mara-Frostsiegel.',
    },
    es: {
      name: 'Sumergido del Pantano',
      title: 'Carroñero de los juncos negros',
      lore: 'Nacido de viajeros ahogados bajo las raíces de turba. Rodean a su presa y atacan por los flancos.',
      tactic: 'Hoja de plata + Aceite necrófago. Atrapa su embestida con sellos de escarcha de Mara.',
    },
    pt: {
      name: 'Afogador do Brejo',
      title: 'Carniceiro dos juncos negros',
      lore: 'Nascido de viajantes afogados sob raízes de turfa. Cercam a presa e atacam pelos flancos.',
      tactic: 'Lâmina de prata + Óleo necrófago. Prenda suas investidas nas armadilhas de Mara.',
    },
    it: {
      name: 'Drowner della Palude',
      title: 'Sciacallo delle canne nere',
      lore: 'Nati da viandanti annegati nella torba. Accerchiano la preda e colpiscono dai fianchi.',
      tactic: 'Lama d’argento + Olio per necrofagi. Intrappolali nei sigilli di Mara.',
    },
    zh: {
      name: '沼泽水鬼',
      title: '黑芦丛中的蛙眼食尸怪',
      lore: '由沉入泥炭树根下的溺死旅人化生。它们会拉大弧线包抄猎物并从侧翼突袭。',
      tactic: '银剑配食尸鬼油，用玛拉霜印困住它们的侧翼突进。',
    },
    ja: {
      name: '湿地のドラウナー',
      title: '黒葦の蛙目屍食鬼',
      lore: '泥炭の根に引きずり込まれた溺死者の成れの果て。獲物を大きく取り囲み、側面から飛び掛かる。',
      tactic: '銀の剣＋屍食鬼の油。マーラの氷結罠で側面突進を封じよ。',
    },
    vi: {
      name: 'Drowner Đầm Lầy',
      title: 'Kẻ ăn xác giữa lau sậy đen',
      lore: 'Sinh ra từ lữ khách chết đuối dưới rễ bùn. Chúng vòng vây theo vòng cung rộng và đánh tạt sườn.',
      tactic: 'Kiếm bạc + Dầu diệt thây. Gài bẫy băng Mara để chặn cú lao sườn.',
    },
    ar: {
      name: 'غريق المستنقع',
      title: 'نباش القصب الأسود',
      lore: 'وُلد من المسافرين الغرقى تحت جذور الخث. يطوّق فريسته ويضرب من الأجنحة.',
      tactic: 'نصل فضي + زيت آكلي الجيف. اصطد اندفاعهم في أختام مارا الجليدية.',
    },
    fa: {
      name: 'غرق‌شده باتلاق',
      title: 'لاشخور نیزارهای سیاه',
      lore: 'برآمده از مسافران غرق‌شده زیر ریشه‌های پوده‌ای. طعمه را دور می‌زنند و از پهلو یورش می‌برند.',
      tactic: 'تیغه نقره + روغن مردارخوار. یورش پهلویی‌شان را در تله یخی مارا گیر بینداز.',
    },
    elv: {
      name: 'Nîn-Drowner',
      title: 'Raug i-nîn morn',
      lore: 'Onnen o farn nînen nu thûn. Aphar pen-thîr.',
      tactic: 'Megil Celeb + Oil-Nîn. Dortha na teith ring Mara.',
    },
    orc: {
      name: 'BOG DROWNER',
      title: 'SLIMY SWAMP CREEPER',
      lore: 'DROWNED STUNTIES DRAGGED IN DA MUD! DEY CIRCLE WIDE AN’ STAB YER SIDE.',
      tactic: 'MOON-CHOPPA + CORPSE-GREASE! FREEZE EM IN MARA TRAPS!',
    },
  },
  upyr: {
    en: {
      name: 'Blood Upyr',
      title: 'Gorged corpse-hunter of barrow ditches',
      lore: 'Gaunt, sinewy carrion-eaters drawn to spilled blood and the Nav Brand. Under dead of night their packs stalk even experienced veduns.',
      tactic: 'Evade their crimson lunge for a 1.6x Riposte, or chill them inside Mara traps.',
    },
    ru: {
      name: 'Кровавый упырь',
      title: 'Кровожадный хищник древних курганов',
      lore: 'Жилистые падальщики, чующие пролитую кровь и Метку Нави. В глухую ночь самые матёрые упыри выходят на охоту за ведунами.',
      tactic: 'Уклоняйтесь от красного выпада для контрудара 1.6× или замедляйте их знаком Мары.',
    },
    uk: {
      name: 'Кривавий упир',
      title: 'Кровожерний хижак давніх курганів',
      lore: 'Жилисті падальники, що чують пролиту кров і Мітку Наві. Глупої ночі полюють навіть на досвідчених відунів.',
      tactic: 'Ухиляйтеся від кривавого випаду для контрудару 1.6× або сповільнюйте знаком Мари.',
    },
    pl: {
      name: 'Krwawy Upiór',
      title: 'Żarłoczny łowca z kurhanowych rowów',
      lore: 'Żylaste padlinożercy przyciągane przez krew i Znamię Nawi. Nocą polują nawet na doświadczonych wiedźminów.',
      tactic: 'Uniknij szkarłatnego skoku dla kontry 1.6× lub spowolnij znakiem Mary.',
    },
    fr: {
      name: 'Upyr Sanglant',
      title: 'Chasseur affamé des fosses de tumulus',
      lore: 'Charognards nerveux attirés par le sang et la Marque de Nav. À minuit, leurs meutes traquent même les vétérans.',
      tactic: 'Esquivez leur fente cramoisie pour une Riposte 1.6×, ou gelez-les sous Mara.',
    },
    de: {
      name: 'Blut-Upyr',
      title: 'Gieriger Aasjäger der Hügelgräber',
      lore: 'Sehnige Leichenfresser, angelockt von Blut und Naw-Mal. Nachts hetzen ihre Rudel selbst erfahrene Wedunen.',
      tactic: 'Weiche dem roten Sprung für 1.6× Konter aus oder verlangsame sie mit Mara.',
    },
    es: {
      name: 'Upyr de Sangre',
      title: 'Cazador carroñero de las fosas',
      lore: 'Devoradores atraídos por la sangre y la Marca de Nav. De noche acechan incluso a veduns veteranos.',
      tactic: 'Esquiva su embestida carmesí para un Contragolpe 1.6× o frénalos con Mara.',
    },
    pt: {
      name: 'Upyr Sanguinário',
      title: 'Caçador voraz das valas do túmulo',
      lore: 'Carniceiros atraídos por sangue e pela Marca de Nav. À noite perseguem até veduns veteranos.',
      tactic: 'Esquive do bote carmesim para Contra-Ataque 1.6× ou congele-os em Mara.',
    },
    it: {
      name: 'Upyr di Sangue',
      title: 'Famelico cacciatore dei fossati',
      lore: 'Divoratori nervosi attirati dal sangue e dal Marchio di Nav. Di notte danno la caccia ai vedun.',
      tactic: 'Schiva l’affondo cremisi per un Contrattacco 1.6× o rallentali con Mara.',
    },
    zh: {
      name: '嗜血尸妖',
      title: '古冢壕沟的贪婪猎尸者',
      lore: '精瘦凶狠的食腐怪物，会被鲜血与幽冥烙印吸引。午夜成群出没，连老练猎魔人也敢狩猎。',
      tactic: '闪避赤红扑击触发 1.6× 反击，或用玛拉陷阱减速。',
    },
    ja: {
      name: 'ブラッド・ウプィリ',
      title: '古墳の溝に潜む血飢えの屍猟犬',
      lore: 'こぼれた血とナヴィの烙印に惹かれる獰猛な屍食獣。深夜には熟練のヴェドゥンすら襲う。',
      tactic: '紅の突進を回避して1.6倍カウンターを狙うか、マーラの罠で凍らせよ。',
    },
    vi: {
      name: 'Upyr Khát Máu',
      title: 'Thợ săn xác vùng hào gò mộ',
      lore: 'Quái thú gân guốc bị thu hút bởi máu tươi và Ấn Nav. Giữa đêm bầy của chúng săn cả những thợ săn lão luyện.',
      tactic: 'Né cú lao đỏ thẫm để phản đòn 1.6× hoặc làm chậm trong bẫy Mara.',
    },
    ar: {
      name: 'أوبير الدم',
      title: 'صياد الجيف في خنادق التلال',
      lore: 'آكلات جيف شرسة تنجذب إلى الدم ووسم ناف. في جوف الليل تطارد حتى أمهر الصيادين.',
      tactic: 'راوغ انقضاضها القرمزي لهجوم مرتد 1.6× أو جمّدها في فخاخ مارا.',
    },
    fa: {
      name: 'اوپیر خون‌آشام',
      title: 'شکارچی لاشه خندق‌های گور',
      lore: 'مردارخواران درنده‌ای که بوی خون و داغ ناو را می‌فهمند و نیمه‌شب حتی ودون‌های آزموده را تعقیب می‌کنند.',
      tactic: 'از یورش سرخ‌رنگ جاخالی بده تا ضربه متقابل ۱.۶× بزنی یا با تله مارا کندشان کن.',
    },
    elv: {
      name: 'Upyr Sereg',
      title: 'Fara-morn haudh',
      lore: 'Raug maeg túlien na sereg ar teith-Morgul.',
      tactic: 'Rosto lunge caran an 1.6× riposte egor ring Mara.',
    },
    orc: {
      name: 'BLOOD GHOUL',
      title: 'DITCH CORPSE-BITER',
      lore: 'SKINNY BLOOD-SNIFFERS HUNTIN’ AT MIDNIGHT!',
      tactic: 'ROLL PAST RED POUNCE FER BIG RIPOSTE CRIT OR FREEZE WITH MARA!',
    },
  },
  bandit: {
    en: {
      name: 'Mire Marauder',
      title: 'Oathbreaker cutthroat in boiled hide',
      lore: 'Deserters and grave-robbers who linger near the sunken barrow. They raise iron-bossed oak shields against reckless light slashes.',
      tactic: 'Steel blade. Shatter their front shield guard with Veles shockwave or a Heavy Cleave [F].',
    },
    ru: {
      name: 'Лиходей топи',
      title: 'Разбойник, не ведающий стыда',
      lore: 'Дезертиры и расхитители могил у старого кургана. Они кроются за дубовым щитом от лёгких взмахов, выжидая ошибку.',
      tactic: 'Стальной меч. Сбивайте их щитовой блок волной Велеса или сильным ударом [F].',
    },
    uk: {
      name: 'Розбійник мочарів',
      title: 'Лиходій без честі й сорому',
      lore: 'Дезертири й грабіжники могил біля старого кургану. Прикриваються дубовим щитом від легких ударів.',
      tactic: 'Сталевий меч. Збивайте щитовий блок хвилею Велеса чи сильним ударом [F].',
    },
    pl: {
      name: 'Bagnisty Rzezimieszek',
      title: 'Wiarołomca w utwardzanej skórze',
      lore: 'Dezerterzy i rabusie grobów kręcący się przy zalanym kurhanie. Zasłaniają się dębową tarczą przed lekkim cięciem.',
      tactic: 'Stalowy miecz. Rozbij ich gardę falą Welesa lub Ciężkim Ciosem [F].',
    },
    fr: {
      name: 'Maraudeur du Marais',
      title: 'Parjure en cuir bouilli',
      lore: 'Déserteurs et pilleurs de tombes rôdant près du tumulus. Leurs boucliers de chêne bloquent les coups légers.',
      tactic: 'Lame d’acier. Brisez leur garde par l’onde de Veles ou une Frappe Lourde [F].',
    },
    de: {
      name: 'Moor-Marodeur',
      title: 'Eidbrüchiger Halsabschneider',
      lore: 'Deserteure und Grabräuber am Hügelgrab. Sie wehren leichte Hiebe mit eisenbeschlagenen Eichenschilden ab.',
      tactic: 'Stahlklinge. Brich ihren Schildblock mit der Weles-Druckwelle oder Schwerem Hieb [F].',
    },
    es: {
      name: 'Merodeador del Pantano',
      title: 'Degollador perjuro en cuero cocido',
      lore: 'Desertores y saqueadores de tumbas cerca del túmulo. Alzan escudos de roble contra tajos ligeros.',
      tactic: 'Hoja de acero. Rompe su escudo con la onda de Veles o Tajo Pesado [F].',
    },
    pt: {
      name: 'Saqueador do Brejo',
      title: 'Degolador perjuro em couro cozido',
      lore: 'Desertores e ladrões de túmulos rondando o jazigo. Erguem escudos de carvalho contra cortes leves.',
      tactic: 'Lâmina de aço. Quebre o bloqueio com onda de Veles ou Golpe Pesado [F].',
    },
    it: {
      name: 'Predone della Palude',
      title: 'Tagliagole spergiuro in cuoio bollito',
      lore: 'Disertori e tombaroli attorno al tumulo. Alzano scudi di quercia contro i colpi leggeri.',
      tactic: 'Lama d’acciaio. Spezza la loro guardia con Veles o Colpo Pesante [F].',
    },
    zh: {
      name: '沼泽悍匪',
      title: '披着硬皮甲的背誓盗墓贼',
      lore: '徘徊在古冢附近的逃兵与盗墓者。面对莽撞的轻击，他们会举起铁箍橡木盾格挡。',
      tactic: '使用钢剑，并用维列斯冲击波或重劈 [F] 击碎其正面盾防。',
    },
    ja: {
      name: '湿地の略奪者',
      title: '煮革を纏う背信の盗掘者',
      lore: '古墳付近に居座る脱走兵と墓荒らし。軽率な弱攻撃は鉄鋲付き樫の盾で防ぐ。',
      tactic: '鋼の剣。ヴェレスの衝撃波か強攻撃 [F] で正面ガードを粉砕せよ。',
    },
    vi: {
      name: 'Thảo Khấu Đầm Lầy',
      title: 'Kẻ bội ước khoác giáp da',
      lore: 'Lính đào ngũ và kẻ trộm mộ lảng vảng quanh gò mộ. Chúng giương khiên sồi đỡ các đòn chém nhẹ.',
      tactic: 'Kiếm thép. Phá thế thủ khiên bằng sóng xung kích Veles hoặc Chém Mạnh [F].',
    },
    ar: {
      name: 'نهاب المستنقع',
      title: 'قاطع طريق ناكث للعهد',
      lore: 'فارّون ولصوص قبور يتربصون قرب التلّ. يرفعون تروس البلوط ضد الضربات الخفيفة.',
      tactic: 'نصل فولاذي. حطم دفاعهم بموجة فيليس أو الضربة الثقيلة [F].',
    },
    fa: {
      name: 'راهزن باتلاق',
      title: 'گلوبر پیمان‌شکن با چرم پخته',
      lore: 'سربازان فراری و قبرکن‌های اطراف گورپشته که سپر بلوط جلوی ضربات سبک می‌گیرند.',
      tactic: 'تیغه فولاد. سپرشان را با موج ولس یا ضربه سنگین [F] بشکن.',
    },
    elv: {
      name: 'Cambrîn Rhovan',
      title: 'Dúnedain ú-gweth',
      lore: 'Maethor dîn thand tawar nu maeth hain.',
      tactic: 'Megil Ang. Raco thand na Veles egor Maeth Beleg [F].',
    },
    orc: {
      name: 'BOG THUG',
      title: 'SHIELD-HIDIN’ GRAVE-ROBBER',
      lore: 'DESERTERS LOOTIN’ DA MOUND! DEY HIDE BEHIND WOOD SHIELDS FROM WEAK SLASHES.',
      tactic: 'IRON-CHOPPA! BASH SHIELD WITH VELES PUSH OR HEAVY CLEAVE [F]!',
    },
  },
  leshy: {
    en: {
      name: 'Ancient Leshy',
      title: 'Lord of Roots & Stag-Skull Warden',
      lore: 'Ancient forest spirit bound to Likholesye by Elder Miroslav’s dark pact. Three cursed Nav totems weave a bark ward around its heartwood.',
      tactic: 'Purge the 3 cursed totems with Svarog fire first, or parley with [E] before striking, then sear bark with Silver + Relict Oil.',
    },
    ru: {
      name: 'Древний Леший',
      title: 'Владыка корней и рогатый страж бора',
      lore: 'Древний дух чащи, прикованный к Лихолесью тёмным обетом старосты Мирослава. Три проклятых тотема Нави плетут вокруг него броню.',
      tactic: 'Сожгите Сварогом 3 тотема, либо заговорите с ним [E] до боя; в схватке бейте серебром с маслом против реликтов.',
    },
    uk: {
      name: 'Прадавній Лісовик',
      title: 'Володар коріння й рогатий вартовий',
      lore: 'Давній дух пущі, прикутий до Лихолісся темним обітом Мирослава. Три прокляті тотеми Наві плетуть навколо нього броню.',
      tactic: 'Спершу спаліть Сварогом 3 тотеми або поговоріть [E] до бою; бийте сріблом і олією проти реліктів.',
    },
    pl: {
      name: 'Pradawny Leszy',
      title: 'Władca Korzeni i Strażnik Boru',
      lore: 'Pradawny duch puszczy spętany paktem sołtysa Mirosława. Trzy przeklęte totemy Nawi tkają wokół niego pancerz z kory.',
      tactic: 'Spal 3 totemy ogniem Swaroga lub pertraktuj [E] przed walką; tnij srebrem z olejem przeciw reliktom.',
    },
    fr: {
      name: 'Ancien Lechy',
      title: 'Seigneur des Racines et Gardien au Crâne de Cerf',
      lore: 'Esprit millénaire lié au bois par le pacte de Miroslav. Trois totems maudits tissent une garde d’écorce autour de son cœur.',
      tactic: 'Purgez les 3 totems par Svarog ou parlemente [E] avant d’attaquer, puis frappez à l’Argent + Huile Relique.',
    },
    de: {
      name: 'Uralter Leszy',
      title: 'Herr der Wurzeln & Hirschschädel-Wächter',
      lore: 'Uralter Waldgeist, gebunden durch Miroslavs Pakt. Drei verfluchte Totems weben einen Rindenschild um sein Kernholz.',
      tactic: 'Tilge zuerst die 3 Totems mit Swarog oder verhandle [E] vor dem Kampf; schlage mit Silber + Reliktöl zu.',
    },
    es: {
      name: 'Antiguo Leshy',
      title: 'Señor de las Raíces y Guardián Astado',
      lore: 'Espíritu milenario atado por el pacto de Miroslav. Tres tótems malditos tejen una coraza de corteza.',
      tactic: 'Purga los 3 tótems con Svarog o parlamenta [E] antes de atacar, luego hiere con Plata + Aceite de Relictos.',
    },
    pt: {
      name: 'Leshy Ancião',
      title: 'Senhor das Raízes e Guardião de Chifres',
      lore: 'Espírito ancestral preso pelo pacto de Miroslav. Três totens amaldiçoados tecem um escudo de casca.',
      tactic: 'Purifique os 3 totens com Svarog ou negocie [E] antes de golpear; use Prata + Óleo de Relíquias.',
    },
    it: {
      name: 'Antico Leshy',
      title: 'Signore delle Radici e Custode Cornuto',
      lore: 'Antico spirito legato dal patto di Miroslav. Tre totem maledetti tessono una corazza di corteccia.',
      tactic: 'Purifica i 3 totem con Svarog o tratta [E] prima di colpire; colpisci con Argento + Olio per Relitti.',
    },
    zh: {
      name: '太古林精',
      title: '盘根之主与鹿颅守卫',
      lore: '被米罗斯拉夫的黑暗誓约束缚在凶林的古神。三座诅咒图腾为其树心编织护甲。',
      tactic: '先用斯瓦罗格焚毁三座图腾，或开战前按 [E] 议和；交战时用银剑配残物油。',
    },
    ja: {
      name: '古のレーシィ',
      title: '根の主にして鹿頭蓋の守護者',
      lore: 'ミロスラフの暗い契約でリホレシエに縛られた森の古霊。三つの呪われたトーテムが樹皮の守りを編む。',
      tactic: 'まずスヴァローグで三つのトーテムを焼くか戦闘前に [E] で交渉せよ。戦うなら銀剣＋遺物油で斬れ。',
    },
    vi: {
      name: 'Cổ Thần Leshy',
      title: 'Chúa Tể Rễ Cây & Người Gác Sọ Hươu',
      lore: 'Cổ linh rừng bị trói buộc bởi khế ước đen tối của Miroslav. Ba vật tổ nguyền rủa dệt lớp giáp vỏ cây.',
      tactic: 'Thiêu 3 vật tổ bằng Svarog hoặc thương lượng [E] trước khi đánh; dùng Kiếm Bạc + Dầu Cổ Vật.',
    },
    ar: {
      name: 'ليشي القديم',
      title: 'سيد الجذور وحارس جمجمة الأيّل',
      lore: 'روح غابات قديمة مقيّدة بعهد ميروسلاف المظلم. تنسج ثلاثة طواطم ملعونة درعاً من اللحاء حول قلبه.',
      tactic: 'طهّر الطواطم الثلاثة بسفاروغ أو تفاوض [E] قبل القتال، ثم اضرب بالفضة + زيت الآثار.',
    },
    fa: {
      name: 'لشی باستانی',
      title: 'ارباب ریشه‌ها و نگهبان جمجمه گوزن',
      lore: 'روح کهن جنگل که با پیمان سیاه میروسلاو بسته شده. سه توتم نفرین‌شده سپر پوسته‌ای پیرامون او می‌بافند.',
      tactic: 'نخست ۳ توتم را با اسواروگ بسوزان یا پیش از حمله با [E] گفت‌وگو کن؛ سپس با نقره و روغن آثار بزن.',
    },
    elv: {
      name: 'Taur-Hîr Orchal',
      title: 'Hîr i-Thûn & Tirn-Rîf',
      lore: 'Fëa iaur gwannen na Miroslav. Nel tharad carar thand rîf.',
      tactic: 'Raco nel tharad na Svarog egor pedo sídh [E], ede maetho na Celeb + Oil.',
    },
    orc: {
      name: 'BIG TREE-DEMON BOSS',
      title: 'KING OF ROOTS & STAG-SKULLS',
      lore: 'ANCIENT WOOD-SPIRIT TIED BY MIROSLAV’S DEAL! THREE TOTEMS GIVE HIM HARD BARK.',
      tactic: 'BURN 3 TOTEMS WITH SVAROG OR TALK TRUCE [E] FIRST, DEN CHOP WITH MOON-CHOPPA!',
    },
  },
};

export function translateDialogueKey(raw: string, lang: LanguageCode): string {
  const key = raw.trim();
  const entry = DIALOGUE_TEXTS[key];
  if (!entry) return key;
  return entry[lang] ?? entry.en;
}

export function getLocalizedSpeaker(
  npcId: 'zoryana' | 'miroslav' | 'shrine' | 'leshy',
  lang: LanguageCode,
): string {
  const entry = SPEAKER_NAMES[npcId];
  return entry[lang] ?? entry.en;
}

export function getLocalizedQuestNode(
  id: QuestNodeId,
  motivation: PlayerMotivationId,
  lang: LanguageCode,
): { title: string; description: string } {
  const byLang = QUEST_LOCALIZED[id];
  const entry = byLang[lang] ?? byLang.en;
  return {
    title: entry.title,
    description: entry.desc[motivation],
  };
}

export function getLocalizedTrackEcho(
  id: string,
  fallbackTitleEn: string,
  fallbackTitleRu: string,
  fallbackBodyEn: string,
  fallbackBodyRu: string,
  lang: LanguageCode,
): { title: string; line: string } {
  const byLang = ECHO_LOCALIZED[id];
  if (byLang) {
    const entry = byLang[lang] ?? byLang.en;
    if (entry) return entry;
  }
  const isRu = lang === 'ru' || lang === 'uk';
  return {
    title: isRu ? fallbackTitleRu : fallbackTitleEn,
    line: isRu ? fallbackBodyRu : fallbackBodyEn,
  };
}

export function getLocalizedLoreNote(
  id: string,
  fallbackTitleEn: string,
  fallbackTitleRu: string,
  fallbackBodyEn: string,
  fallbackBodyRu: string,
  lang: LanguageCode,
): { title: string; body: string } {
  const byLang = LORE_LOCALIZED[id];
  if (byLang) {
    const entry = byLang[lang] ?? byLang.en;
    if (entry) return entry;
  }
  const isRu = lang === 'ru' || lang === 'uk';
  return {
    title: isRu ? fallbackTitleRu : fallbackTitleEn,
    body: isRu ? fallbackBodyRu : fallbackBodyEn,
  };
}

export function getLocalizedBestiaryEntry(
  entry: Pick<BestiaryEntry, 'kind' | 'nameEn' | 'nameRu' | 'titleEn' | 'titleRu' | 'loreEn' | 'loreRu' | 'tacticEn' | 'tacticRu'>,
  lang: LanguageCode,
): { name: string; title: string; lore: string; tactic: string } {
  const byLang = BESTIARY_LOCALIZED[entry.kind];
  if (byLang) {
    const loc = byLang[lang] ?? byLang.en;
    if (loc) return loc;
  }
  const isRu = lang === 'ru' || lang === 'uk';
  return {
    name: isRu ? entry.nameRu : entry.nameEn,
    title: isRu ? entry.titleRu : entry.titleEn,
    lore: isRu ? entry.loreRu : entry.loreEn,
    tactic: isRu ? entry.tacticRu : entry.tacticEn,
  };
}

export type WispTopicId = 'dam' | 'barrow' | 'chest' | 'perun_circle' | 'watchpost';

const CAMPFIRE_CHRONICLES: Record<'dawn' | 'dusk' | 'night', { titleRu: string; lineRu: string; titleEn: string; lineEn: string }> = {
  dawn: {
    titleRu: 'ХРОНИКА КОСТРА · РАССВЕТ',
    lineRu: '«Угли хранят тёплое дыхание Зоряны и старосты: на рассвете травы полны сока, а утопцы жмутся к мелководью.»',
    titleEn: 'HEARTH CHRONICLE · DAWN',
    lineEn: '“Warm embers hold village whispers: at dawn herbs brim with sap, and drowners hug the shallows.”',
  },
  dusk: {
    titleRu: 'ХРОНИКА КОСТРА · СУМЕРКИ',
    lineRu: '«Багровый закат будит волчий медальон: в сумерках контрудар режет глубже, а огни Збруча ярче.»',
    titleEn: 'HEARTH CHRONICLE · DUSK',
    lineEn: '“Crimson dusk wakes the wolf medallion: ripostes bite deeper now, and Zbruch’s braziers burn fierce.”',
  },
  night: {
    titleRu: 'ХРОНИКА КОСТРА · ПОЛНОЧЬ',
    lineRu: '«В глухую полночь тени сгущаются у кургана и западной заставы — держи серебро наготове и слушай знак Макоши.»',
    titleEn: 'HEARTH CHRONICLE · MIDNIGHT',
    lineEn: '“At midnight shadows gather round the barrow and ruined watchpost — keep Silver drawn and Makosh close.”',
  },
};

const WISP_WHISPERS: Record<WispTopicId, { titleRu: string; lineRu: string; titleEn: string; lineEn: string }> = {
  dam: {
    titleRu: 'ШЁПОТ МАВКИ · ЗАПРУДА',
    lineRu: '«Подгнившие затворы держат чёрную воду Нави... Спусти запруду [E], и тайник под курганом откроется.»',
    titleEn: 'WISP WHISPER · THE WEIR',
    lineEn: '“Rotted sluice beams hold Nav’s dark water... Drain the dam [E] to bare the sunken barrow crypt.”',
  },
  barrow: {
    titleRu: 'ШЁПОТ МАВКИ · КУРГАН',
    lineRu: '«Три камня кургана поют в лад: зажги руны строго по порядку 1 → 2 → 3!»',
    titleEn: 'WISP WHISPER · THE BARROW',
    lineEn: '“Three barrow stones sing in measure: kindle the runes strictly in sequence 1 → 2 → 3!”',
  },
  chest: {
    titleRu: 'ШЁПОТ МАВКИ · СУНДУК НАВИ',
    lineRu: '«Узы сняты с проклятого сундука — открой его [E] и забери ведьминское серебро.»',
    titleEn: 'WISP WHISPER · CURSED CHEST',
    lineEn: '“The seals have fallen from the cursed chest — claim its silver and bog herbs [E].”',
  },
  perun_circle: {
    titleRu: 'ШЁПОТ МАВКИ · КРУГ ПЕРУНА',
    lineRu: '«На восточной поляне камни помнят грозовой обет Перуна. Здесь даже сталь звенит молнией.»',
    titleEn: 'WISP WHISPER · PERUN’S CIRCLE',
    lineEn: '“On the eastern glade, ancient monoliths still hum with Perun’s storm-vow.”',
  },
  watchpost: {
    titleRu: 'ШЁПОТ МАВКИ · ЗАСТАВА',
    lineRu: '«Разбитый частокол на западе хранит следы беглых разбойников — береги спину от засад упырей.»',
    titleEn: 'WISP WHISPER · WATCHPOST',
    lineEn: '“The shattered western palisade marks old brigand trails — watch the gloom for prowling upyrs.”',
  },
};

export function getLocalizedCampfireChronicle(
  tod: 'dawn' | 'dusk' | 'night',
  lang: LanguageCode,
): { title: string; line: string } {
  const c = CAMPFIRE_CHRONICLES[tod];
  const isRu = lang === 'ru' || lang === 'uk';
  return {
    title: isRu ? c.titleRu : c.titleEn,
    line: isRu ? c.lineRu : c.lineEn,
  };
}

export function getLocalizedWispWhisper(
  topic: WispTopicId,
  lang: LanguageCode,
): { title: string; line: string } {
  const w = WISP_WHISPERS[topic];
  const isRu = lang === 'ru' || lang === 'uk';
  return {
    title: isRu ? w.titleRu : w.titleEn,
    line: isRu ? w.lineRu : w.lineEn,
  };
}

