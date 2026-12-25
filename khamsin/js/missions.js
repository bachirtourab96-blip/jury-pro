// Histoire originale en huit chapitres. t : type d'étape ; p : position [x,z]
const MISSIONS=[
 {name:'Le taxi de l’oncle Robleh',at:[478,97],giver:'Oncle Robleh',reward:3000,
  intro:[['Oncle Robleh','Waryaa ! Mon taxi vert et blanc dort encore devant la mosquée. Une cliente attend au Héron.'],['Oncle Robleh','Conduis-la au port. Et doucement, la peinture est neuve !']],
  car:['taxi',400,112,0],steps:[{t:'car',type:'taxi',txt:'Montez dans le taxi vert et blanc'},{t:'go',p:[520,-56],stop:1,txt:'Allez chercher Safia au Héron',say:['Safia','Nabad ! Vite, mon bateau part bientôt.']},{t:'go',p:[340,8],stop:1,time:70,txt:'Déposez Safia au port'}],end:['Safia','Mahadsanid ! Je dirai du bien de toi à toute la ville.']},
 {name:'Les cabris d’Ayeeyo',at:[215,380],giver:'Ayeeyo Khadra',reward:3500,
  intro:[['Ayeeyo Khadra','Mes cabris ont mangé la corde et les voilà partis dans tout Balbala.'],['Ayeeyo Khadra','Approche-toi d’eux à pied, ils te suivront. Ramène-les-moi tous les quatre.']],
  steps:[{t:'goats',pts:[[172,420],[125,378],[262,322],[165,318]],home:[215,384],txt:'Retrouvez les cabris et ramenez-les'}],end:['Ayeeyo Khadra','Ah ! Celui-là a encore mangé une affiche. Tiens, pour ta peine.']},
 {name:'Le hagbad volé',at:[460,232],giver:'Saada',reward:6000,
  intro:[['Saada','Le hagbad des femmes du Quartier 5, toute l’épargne du mois, volé !'],['Saada','Il file en berline rouge. Bloque-le, cogne sa voiture, mais ramène la caisse.']],
  steps:[{t:'car',txt:'Trouvez un véhicule'},{t:'chase',at:[400,190],to:[400,140],txt:'Percutez la berline rouge du voleur'},{t:'go',p:[460,232],txt:'Rapportez la caisse à Saada'}],end:['Saada','Toutes les familles te remercient. Ce soir, tu manges chez nous.']},
 {name:'L’or blanc de l’Assal',at:[338,62],giver:'Capitaine Houmed',reward:9000,
  intro:[['Capitaine Houmed','Mon boutre part pour Tadjourah et il me manque le sel de l’Assal.'],['Capitaine Houmed','Prends le pick-up. La route passe par Arta, puis descend vers le lac.']],
  car:['pickup',346,78,0],steps:[{t:'car',type:'pickup',txt:'Montez dans le pick-up'},{t:'go',p:[-478,28],stop:1,txt:'Roulez jusqu’au lac Assal',say:['Les saliniers','Charge vite, il fait 45 degrés ! Et attention, le vent se lève.'],storm:1},{t:'go',p:[340,60],stop:1,time:210,txt:'Rapportez le sel au port'}],end:['Capitaine Houmed','Du beau sel, bien blanc. Tu conduis comme un vrai routier.']},
 {name:'Grand Bara, plein gaz',at:[-135,606],giver:'Warsame',reward:8000,
  intro:[['Warsame','Tu vois cette plaine ? Pas un arbre, pas un mur. Que de la vitesse.'],['Warsame','Huit portes. Bats mon temps et le tout-terrain retient ton nom.']],
  car:['tout',-128,592,3.1],steps:[{t:'car',type:'tout',txt:'Montez dans le tout-terrain'},{t:'race',time:75,pts:[[-135,560],[-100,520],[-130,500],[-185,515],[-205,560],[-175,595],[-105,580],[-140,545]],txt:'Passez toutes les portes'}],end:['Warsame','Par ma barbe ! Personne n’avait fait ça depuis mon cousin.']},
 {name:'Le train d’Ali Sabieh',at:[95,745],giver:'Chef de gare Bogoreh',reward:9000,
  intro:[['Chef de gare Bogoreh','Cette vieille gare va devenir un musée. Des trafiquants veulent sa cloche.'],['Chef de gare Bogoreh','Ils ont prévenu la police contre toi. Sème-la, puis cache la cloche à Dikhil.']],
  steps:[{t:'heat',n:3,txt:'Semez la police'},{t:'go',p:[-360,660],txt:'Portez la cloche à Dikhil'}],end:['Chef de gare Bogoreh','La cloche est en sécurité. Elle sonnera pour toi à l’ouverture.']},
 {name:'Le phare d’Obock',at:[-70,-335],giver:'Docteure Mariam',reward:12000,
  intro:[['Docteure Mariam','Le gardien du phare de Ras Bir a besoin de ses médicaments avant la nuit.'],['Docteure Mariam','La piste longe le golfe. Ne traîne pas, mais arrive entier.']],
  car:['tout',-58,-330,1.57],steps:[{t:'go',p:[478,-598],time:120,txt:'Livrez les médicaments au phare de Ras Bir'}],end:['Le gardien','Avec toi, la lumière du golfe ne s’éteindra pas.']},
 {name:'Le mariage du 27 juin',at:[490,42],giver:'Safia',reward:27000,
  intro:[['Safia','Tu te souviens de moi ? Je me marie ce soir, à Tadjourah !'],['Safia','Conduis-moi là-bas. Toute la ville t’attend.']],
  car:['taxi',478,37,1.57],steps:[{t:'car',type:'taxi',txt:'Montez dans le taxi des mariés'},{t:'go',p:[-70,-290],stop:1,time:260,txt:'Conduisez la mariée à Tadjourah'}],end:['Safia','Tu es de la famille, maintenant. Regarde le ciel !'],final:1}];
const SHOPS=[{p:[466,137],n:'Skoudehkaris Maman Khadra',c:500,k:'eat',l:'Manger un skoudehkaris'},{p:[336,100],n:'Poisson du Golfe',c:700,k:'eat',l:'Manger un poisson yéménite'},{p:[212,340],n:'Thé shaah de Balbala',c:200,k:'eat',l:'Boire un thé et manger des samboussas'},{p:[-64,-296],n:'La table de Tadjourah',c:600,k:'eat',l:'Manger un mukbaza au miel'},{p:[100,700],n:'Cantine de la gare',c:400,k:'eat',l:'Manger un lahoh'},{p:[580,186],n:'Garage Warsame',c:1500,k:'fix',l:'Réparer et repeindre'},{p:[-360,612],n:'Garage de Dikhil',c:1200,k:'fix',l:'Réparer et repeindre'}];
const FLAGS=[[498,71],[430,87],[372,-85],[605,60],[600,190],[318,120],[287,60],[500,265],[372,160],[195,367],[240,415],[-80,228],[-102,250],[-85,158],[790,240],[70,770],[120,702],[-430,690],[-338,682],[-140,552],[-600,150],[-690,745],[-440,-20],[-95,-335],[-45,-262],[385,-540],[492,-592]];
const BARKS=['Nabad !','Is ka warran ?','Waa yahay, waa yahay.','Quelle chaleur aujourd’hui !','Le khamsin arrive, je le sens.','Tu vas à Tadjourah ?','Un petit thé shaah ?','Mahadsanid !','La mer est belle ce matin.','Tu as vu mes cabris ?'];
const CRIS=['Waryaa !','Hé ! Doucement !','Mais regarde la route !','Aïe, mon dirac !','Appelez la police !'];
