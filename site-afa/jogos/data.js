// Vocabulário: [pt, en, fr, es]. Para o idioma L, mostra-se a palavra em L e o significado em português
// (para quem aprende português, mostra-se o português com o significado em inglês).
window.AFA_VOCAB = [
 ["maçã","apple","pomme","manzana"],["livro","book","livre","libro"],["escola","school","école","escuela"],["água","water","eau","agua"],
 ["amigo","friend","ami","amigo"],["janela","window","fenêtre","ventana"],["manhã","morning","matin","mañana"],["bonito","beautiful","beau","hermoso"],
 ["aprender","learn","apprendre","aprender"],["viagem","journey","voyage","viaje"],["família","family","famille","familia"],["conhecimento","knowledge","savoir","conocimiento"],
 ["casa","house","maison","casa"],["cão","dog","chien","perro"],["gato","cat","chat","gato"],["comida","food","nourriture","comida"],
 ["trabalho","work","travail","trabajo"],["dinheiro","money","argent","dinero"],["tempo","time","temps","tiempo"],["cidade","city","ville","ciudad"],
 ["rua","street","rue","calle"],["carro","car","voiture","coche"],["mesa","table","table","mesa"],["cadeira","chair","chaise","silla"],
 ["porta","door","porte","puerta"],["sol","sun","soleil","sol"],["lua","moon","lune","luna"],["chuva","rain","pluie","lluvia"],
 ["mão","hand","main","mano"],["cabeça","head","tête","cabeza"],["olho","eye","œil","ojo"],["coração","heart","cœur","corazón"],
 ["pão","bread","pain","pan"],["leite","milk","lait","leche"],["café","coffee","café","café"],["professor","teacher","professeur","profesor"],
 ["aluno","student","élève","alumno"],["caneta","pen","stylo","bolígrafo"],["papel","paper","papier","papel"],["telefone","phone","téléphone","teléfono"],
 ["feliz","happy","heureux","feliz"],["triste","sad","triste","triste"],["grande","big","grand","grande"],["pequeno","small","petit","pequeño"],
 ["novo","new","nouveau","nuevo"],["velho","old","vieux","viejo"],["rápido","fast","rapide","rápido"],["devagar","slow","lent","lento"],
 ["sempre","always","toujours","siempre"],["nunca","never","jamais","nunca"],["hoje","today","aujourd'hui","hoy"],["amanhã","tomorrow","demain","mañana"],
 ["escrever","write","écrire","escribir"],["falar","speak","parler","hablar"],["ouvir","listen","écouter","escuchar"],["ler","read","lire","leer"],
 ["comer","eat","manger","comer"],["beber","drink","boire","beber"],["dormir","sleep","dormir","dormir"],["correr","run","courir","correr"]
];
// Completa a frase: {s: frase com ___, a: resposta, o: opções}
window.AFA_SENTENCES = {
 en: [
  {s:"I ___ a student.",a:"am",o:["am","is","are"]},{s:"She ___ to school every day.",a:"goes",o:["go","goes","going"]},
  {s:"They ___ playing football now.",a:"are",o:["is","are","am"]},{s:"We ___ pizza yesterday.",a:"ate",o:["eat","ate","eaten"]},
  {s:"He doesn't ___ coffee.",a:"drink",o:["drinks","drink","drank"]},{s:"There ___ two books on the table.",a:"are",o:["is","are","be"]},
  {s:"I have lived here ___ 2020.",a:"since",o:["for","since","from"]},{s:"This is ___ umbrella.",a:"an",o:["a","an","the"]},
  {s:"If it rains, we ___ stay at home.",a:"will",o:["would","will","are"]},{s:"She is taller ___ me.",a:"than",o:["then","than","that"]}
 ],
 fr: [
  {s:"Je ___ étudiant.",a:"suis",o:["suis","es","est"]},{s:"Nous ___ du pain.",a:"mangeons",o:["mange","mangeons","mangent"]},
  {s:"Elle ___ à Paris.",a:"habite",o:["habite","habites","habitons"]},{s:"Tu ___ un livre.",a:"as",o:["a","as","ai"]},
  {s:"Ils ___ contents.",a:"sont",o:["est","sont","êtes"]},{s:"___ maison est grande.",a:"La",o:["Le","La","Les"]},
  {s:"Je vais ___ cinéma.",a:"au",o:["à la","au","aux"]},{s:"Vous ___ français ?",a:"parlez",o:["parlons","parlez","parlent"]}
 ],
 es: [
  {s:"Yo ___ estudiante.",a:"soy",o:["soy","eres","es"]},{s:"Ella ___ en Madrid.",a:"vive",o:["vive","vives","viven"]},
  {s:"Nosotros ___ pan.",a:"comemos",o:["como","comemos","comen"]},{s:"Tú ___ un libro.",a:"tienes",o:["tengo","tienes","tiene"]},
  {s:"Ellos ___ felices.",a:"están",o:["está","están","estás"]},{s:"___ casa es grande.",a:"La",o:["El","La","Los"]},
  {s:"Voy ___ colegio.",a:"al",o:["a la","al","a los"]},{s:"¿Tú ___ español?",a:"hablas",o:["hablo","hablas","habla"]}
 ],
 pt: [
  {s:"Eu ___ estudante.",a:"sou",o:["sou","és","é"]},{s:"Nós ___ pão.",a:"comemos",o:["como","comemos","comem"]},
  {s:"Ela ___ em Luanda.",a:"mora",o:["mora","moras","moram"]},{s:"Tu ___ um livro.",a:"tens",o:["tenho","tens","tem"]},
  {s:"Eles ___ felizes.",a:"estão",o:["está","estão","estás"]},{s:"___ casa é grande.",a:"A",o:["O","A","Os"]},
  {s:"Vou ___ escola.",a:"à",o:["à","ao","aos"]},{s:"Tu ___ português?",a:"falas",o:["falo","falas","fala"]}
 ]
};
// Verbos irregulares (inglês): [base, past simple, past participle]
window.AFA_IRREGULAR = [
 ["go","went","gone"],["eat","ate","eaten"],["see","saw","seen"],["take","took","taken"],["write","wrote","written"],["speak","spoke","spoken"],
 ["buy","bought","bought"],["bring","brought","brought"],["think","thought","thought"],["teach","taught","taught"],["drink","drank","drunk"],["begin","began","begun"],
 ["give","gave","given"],["know","knew","known"],["come","came","come"],["do","did","done"],["have","had","had"],["make","made","made"],["say","said","said"],["run","ran","run"]
];
