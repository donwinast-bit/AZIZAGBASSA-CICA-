import { GroupSettings, SpiritualTip } from '../types';

export const DEFAULT_GROUP_SETTINGS: GroupSettings = {
  groupName: 'AZIZAGBASSA',
  tagline: 'Cercle de sagesse, d’entraide et de transmission spirituelle',
  description:
    'AZIZAGBASSA rassemble des femmes et des hommes attachés aux valeurs intemporelles de paix intérieure, de protection bienveillante, de respect des ancêtres et de clarté d’esprit. Retrouvez ici nos astuces spirituelles de tous les temps, nos numéros de contact officiels et le lien direct pour rejoindre le groupe.',
  groupLink: '',
  groupLinkLabel: 'Rejoindre le groupe officiel',
  platformName: 'Groupe officiel',
  welcomeNote:
    'Respect, discrétion et bienveillance guident chacun de nos échanges. Les informations de contact et le lien d’accès sont mis à jour exclusivement par le propriétaire et les personnes autorisées.',
  ownerId: 'system',
};

export const REFERENCE_TIPS: SpiritualTip[] = [
  {
    id: 'ref_purification_sel',
    title: 'La purification par l’eau claire et le gros sel marin',
    category: 'purification',
    tradition: 'Tradition universelle · Intemporel',
    readMinutes: 4,
    excerpt:
      'Depuis des millénaires, l’alliance de l’eau pure et du sel brut accompagne le renouveau d’un foyer et l’allègement des tensions accumulées.',
    content:
      'Dans de nombreuses traditions à travers les âges, le sel est reconnu comme un symbole de stabilité et d’absorption des lourdeurs invisibles, tandis que l’eau incarne le renouvellement constant. Avant d’entamer une nouvelle semaine ou un nouveau cycle, prendre quelques minutes pour renouveler l’atmosphère de sa demeure avec simplicité et intention claire permet de retrouver une sérénité durable.\n\nCe geste ne remplace ni le dialogue ni l’action concrète : il agit comme un point d’ancrage qui aide l’esprit à laisser derrière lui ce qui pèse et à accueillir ce qui élève.',
    elements: [
      'Un bol en céramique ou en verre clair',
      'De l’eau propre à température ambiante',
      'Une petite poignée de gros sel naturel',
      'Quelques pétales de fleurs blanches ou une feuille de laurier',
    ],
    steps: [
      'Aérez la pièce principale dès le lever du jour pendant quelques minutes.',
      'Versez l’eau claire dans le bol et ajoutez le gros sel en prononçant intérieurement une intention de paix et de clarté.',
      'Disposez le bol dans un endroit calme de l’entrée ou de la pièce de vie durant une journée entière.',
      'Le soir venu, videz l’eau à l’extérieur ou dans l’évier avec gratitude, puis rincez soigneusement le récipient.',
    ],
    closingQuote: 'Là où l’on fait place nette avec respect, la lumière revient toujours habiter.',
    imageKey: 'purification',
    featured: true,
    isPublished: true,
    ownerId: 'system',
    isReference: true,
  },
  {
    id: 'ref_paix_aube',
    title: 'Le silence de l’aube et l’intention matinale',
    category: 'paix',
    tradition: 'Sagesse contemplative · Tous les temps',
    readMinutes: 3,
    excerpt:
      'Consacrer dix minutes de recueillement avant le bruit du monde oriente la qualité des paroles et des décisions de toute la journée.',
    content:
      'Les anciens enseignaient que la première heure du matin façonne le ton des heures suivantes. Avant de consulter les nouvelles ou de répondre aux sollicitations, s’asseoir dans le calme permet de se recentrer sur l’essentiel : la gratitude d’être debout, la santé du corps et la droiture du cœur.\n\nÉcrire trois lignes simples dans un carnet dédié ancre cette discipline et nourrit la lucidité au fil des saisons.',
    elements: [
      'Une chaise ou un espace paisible près d’une fenêtre',
      'Un carnet sobre et un stylo',
      'Facultatif : une bougie en cire naturelle allumée en sécurité',
    ],
    steps: [
      'Prenez sept respirations lentes et profondes en relâchant les épaules.',
      'Remerciez sincèrement pour une chose précise déjà présente dans votre vie.',
      'Formulez une seule intention claire pour la journée (patience, écoute, courage ou justesse).',
      'Gardez un instant de silence avant d’ouvrir votre porte sur le monde.',
    ],
    closingQuote: 'Qui maîtrise la première pensée du matin ne subit plus l’agitation du jour.',
    imageKey: 'paix',
    featured: true,
    isPublished: true,
    ownerId: 'system',
    isReference: true,
  },
  {
    id: 'ref_protection_seuil',
    title: 'La vigilance du seuil et l’assainissement par le laurier',
    category: 'protection',
    tradition: 'Héritage des anciens · Foyer',
    readMinutes: 4,
    excerpt:
      'Préserver la paix de son seuil par des gestes mesurés : ordre, parole juste et fumigation douce ou infusion de feuilles séchées.',
    content:
      'Le seuil d’une maison est le lieu de passage entre le dehors et l’intimité familiale. Dans les cultures anciennes, on veillait à le garder propre, accueillant et préservé des paroles amères. Une feuille de laurier séchée, associée à la sauge ou au simple parfum d’encens naturel, rappelle la volonté de ne laisser entrer que la droiture et le respect.\n\nLa véritable protection repose d’abord sur la mesure dans les paroles, la discrétion dans les projets et la qualité des alliances que l’on entretient.',
    elements: [
      'Trois feuilles de laurier séchées',
      'Un petit récipient résistant à la chaleur ou un bouquet de sauge',
      'Une pièce propre et aérée',
    ],
    steps: [
      'Nettoyez l’entrée et débarrassez-la de tout objet cassé ou inutile.',
      'Laissez une fenêtre entrouverte pour renouveler l’air.',
      'Faites circuler doucement la fumée d’herbes séchées (sans excès et en toute sécurité) en suivant les angles de la pièce.',
      'Terminez près de la porte en formulant un vœu de paix pour tous ceux qui franchissent le seuil.',
    ],
    closingQuote: 'Un foyer gardé par la droiture et la discrétion demeure une forteresse paisible.',
    imageKey: 'protection',
    featured: true,
    isPublished: true,
    ownerId: 'system',
    isReference: true,
  },
  {
    id: 'ref_prosperite_miel',
    title: 'Douceur du miel et discipline de la prospérité',
    category: 'prosperite',
    tradition: 'Symbolique d’abondance · Intemporel',
    readMinutes: 4,
    excerpt:
      'Le miel, la cannelle et le laurier évoquent l’harmonie dans le travail, la bénédiction des mains et la gratitude face aux récoltes.',
    content:
      'Partout dans le monde, le miel symbolise le fruit patient de l’effort collectif et de la persévérance. Associé à la cannelle et au laurier dans les rituels familiaux de début de mois, il rappelle que l’abondance durable naît autant de la bénédiction spirituelle que de la rigueur, de l’honnêteté et du partage.\n\nAu-delà du symbole, prendre le temps de bénir son travail et d’offrir un geste de générosité à plus démuni que soi ouvre toujours la voie à la sérénité matérielle.',
    elements: [
      'Une petite cuillère de miel pur',
      'Un bâton de cannelle et une feuille de laurier',
      'Un moment calme en début de mois',
    ],
    steps: [
      'Asseyez-vous calmement et dressez le bilan honnête du mois écoulé.',
      'Notez sur un papier deux engagements concrets pour mieux servir vos projets.',
      'Placez le laurier et la cannelle dans un petit bol sur votre bureau ou table de vie.',
      'Accomplissez dans la semaine un geste de partage discret envers une personne dans le besoin.',
    ],
    closingQuote: 'Les mains qui savent bénir et partager ne manquent jamais d’essentiel.',
    imageKey: 'prosperite',
    featured: false,
    isPublished: true,
    ownerId: 'system',
    isReference: true,
  },
  {
    id: 'ref_rituels_parole',
    title: 'Le jeûne de parole et la prière du soir',
    category: 'rituels',
    tradition: 'Discipline intérieure · Quotidien',
    readMinutes: 3,
    excerpt:
      'Avant de trouver le sommeil, déposer les colères du jour par un pardon lucide et une parole sobre préserve la vitalité de l’âme.',
    content:
      'Nos aînés répétaient qu’il ne faut jamais s’endormir avec une querelle chaude sur le cœur. Le soir venu, lorsque la maison retrouve le silence, un simple examen intérieur suivi d’une prière ou d’une méditation reconnaissante allège l’esprit et restaure le sommeil profond.\n\nÉviter les plaintes inutiles et les jugements hâtifs pendant une journée entière agit comme une véritable retraite intérieure au cœur du quotidien.',
    elements: [
      'Un verre d’eau posé près du chevet',
      'Cinq minutes d’éloignement de tout écran avant de dormir',
    ],
    steps: [
      'Choisissez une heure fixe chaque soir pour fermer les discussions tendues.',
      'Passez en revue vos paroles de la journée et corrigez intérieurement ce qui a manqué de douceur.',
      'Souhaitez la paix à vos proches et à ceux avec qui vous traversez un désaccord.',
      'Accordez-vous un sommeil sans écran ni rumeur.',
    ],
    closingQuote: 'Une parole retenue à temps épargne cent regrets le lendemain.',
    imageKey: 'none',
    featured: false,
    isPublished: true,
    ownerId: 'system',
    isReference: true,
  },
  {
    id: 'ref_sagesse_ancetres',
    title: 'Mémoire des anciens et respect du temps long',
    category: 'sagesse',
    tradition: 'Transmission orale · Héritage',
    readMinutes: 5,
    excerpt:
      'Honorer la mémoire de ceux qui nous ont précédés en cultivant leurs qualités de patience, d’entraide et de fidélité à la parole donnée.',
    content:
      'Chaque génération reçoit un héritage invisible : des conseils murmurés, des proverbes façonnés par l’épreuve, des gestes d’hospitalité transmis sans tapage. Se souvenir des anciens ne consiste pas à vivre dans le passé, mais à puiser dans leurs racines la force d’avancer droit dans le présent.\n\nPrendre soin des liens familiaux, écouter les aînés avec attention et tenir ses promesses forment le socle le plus solide de toute élévation spirituelle.',
    elements: [
      'Un temps d’échange véritable avec un aîné de la famille ou du cercle',
      'Un carnet pour consigner les paroles de sagesse entendues',
    ],
    steps: [
      'Sollicitez un conseil ou un souvenir auprès d’un ancien que vous respectez.',
      'Écoutez jusqu’au bout sans interrompre ni corriger.',
      'Notez une leçon simple qui vous semble utile pour les années à venir.',
      'Transmettez à votre tour un geste de bienveillance ou un mot d’encouragement à un plus jeune.',
    ],
    closingQuote: 'L’arbre qui porte loin ses branches n’oublie jamais ce qui nourrit ses racines.',
    imageKey: 'none',
    featured: false,
    isPublished: true,
    ownerId: 'system',
    isReference: true,
  },
];
