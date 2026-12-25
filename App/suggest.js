/* Karaoke Party — "Me ajuda a escolher" (MVP, sem IA)
   Perguntas rápidas (seleção múltipla) + sugestões a partir do catálogo já
   carregado no app do cantor, usando o estilo (estilo) e o idioma que a
   maioria das músicas já tem marcados. Uma lista curada de sucessos
   completa época, dupla e popularidade onde o catálogo não tem esses dados.
   O botão Pedir reutiliza requestSong(), o mesmo caminho da busca. */
(function () {
    'use strict';

    var MOODS = [
        { id: 'sofrencia', label: 'Sofrência' },
        { id: 'sertanejo', label: 'Sertanejo' },
        { id: 'pagode', label: 'Pagode / Samba' },
        { id: 'festa', label: 'Festa / dançar' },
        { id: 'romantico', label: 'Romântico' },
        { id: 'pop', label: 'Pop' },
        { id: 'rock', label: 'Rock' },
        { id: 'nostalgia', label: 'Nostalgia' },
        { id: 'gospel', label: 'Gospel' },
        { id: 'nacional', label: 'Nacional' },
        { id: 'internacional', label: 'Internacional' }
    ];
    var ERAS = [
        { id: '80', label: 'Anos 80' },
        { id: '90', label: 'Anos 90' },
        { id: '2000', label: 'Anos 2000' },
        { id: '2010', label: '2010 pra cá' }
    ];
    var FORMATS = [
        { id: 'solo', label: 'Sozinho(a)' },
        { id: 'dupla', label: 'Dupla / grupo' }
    ];

    /* Sucessos consagrados: [título, artista, climas, época, dupla, popularidade]
       Casados com o catálogo por título+artista normalizados; só entram nas
       sugestões se existirem no catálogo da festa. */
    var HITS = [
        ['Evidências', 'Chitãozinho & Xororó', 'sofrencia nostalgia', '90', 1, 100],
        ['Fio de Cabelo', 'Chitãozinho & Xororó', 'sofrencia nostalgia', '80', 1, 92],
        ['É o Amor', 'Zezé Di Camargo & Luciano', 'romantico sofrencia nostalgia', '90', 1, 95],
        ['Pense em Mim', 'Leandro & Leonardo', 'sofrencia nostalgia', '90', 1, 90],
        ['Entre Tapas e Beijos', 'Leandro & Leonardo', 'sofrencia festa nostalgia', '90', 1, 88],
        ['Boate Azul', 'Joaquim & Manuel', 'sofrencia nostalgia', '80', 1, 90],
        ['Garçom', 'Reginaldo Rossi', 'sofrencia nostalgia', '80', 0, 88],
        ['Ainda Ontem Chorei de Saudade', 'João Mineiro & Marciano', 'sofrencia nostalgia', '80', 1, 85],
        ['Choram as Rosas', 'Bruno & Marrone', 'sofrencia romantico', '2000', 1, 90],
        ['Dormi na Praça', 'Bruno & Marrone', 'sofrencia', '2000', 1, 86],
        ['Infiel', 'Marília Mendonça', 'sofrencia', '2010', 0, 96],
        ['Alô Porteiro', 'Marília Mendonça', 'sofrencia', '2010', 0, 90],
        ['Supera', 'Marília Mendonça', 'sofrencia festa', '2010', 0, 92],
        ['Todo Mundo Vai Sofrer', 'Marília Mendonça', 'sofrencia festa', '2010', 0, 90],
        ['Atrasadinha', 'Felipe Araújo', 'sofrencia festa', '2010', 1, 85],
        ['Arranhão', 'Henrique & Juliano', 'sofrencia', '2010', 1, 88],
        ['Liberdade Provisória', 'Henrique & Juliano', 'sofrencia', '2010', 1, 86],
        ['Vidinha de Balada', 'Henrique & Juliano', 'festa sofrencia', '2010', 1, 87],
        ['Notificação Preferida', 'Zé Neto & Cristiano', 'sofrencia', '2010', 1, 88],
        ['Largado às Traças', 'Zé Neto & Cristiano', 'sofrencia', '2010', 1, 90],
        ['Barzinho Aleatório', 'Zé Neto & Cristiano', 'sofrencia festa', '2010', 1, 84],
        ['Erro Gostoso', 'Simone Mendes', 'sofrencia', '2010', 0, 90],
        ['Dois Tristes', 'Simone Mendes', 'sofrencia', '2010', 0, 85],
        ['Ficha Limpa', 'Gusttavo Lima', 'sofrencia', '2010', 0, 86],
        ['Balada', 'Gusttavo Lima', 'festa', '2010', 0, 88],
        ['Camarote', 'Wesley Safadão', 'festa', '2010', 0, 85],
        ['Ar Condicionado no 15', 'Wesley Safadão', 'festa sofrencia', '2010', 0, 84],
        ['Só Pra Castigar', 'Wesley Safadão', 'festa', '2010', 0, 83],
        ['Acordando o Prédio', 'Luan Santana', 'festa sofrencia', '2010', 0, 85],
        ['Meteoro', 'Luan Santana', 'romantico festa', '2000', 0, 88],
        ['Te Esperando', 'Luan Santana', 'romantico', '2010', 0, 84],
        ['Ai Se Eu Te Pego', 'Michel Teló', 'festa', '2010', 0, 90],
        ['Dança Kuduro', 'Lucenzo', 'festa internacional', '2010', 1, 85],
        ['Que Tiro Foi Esse', 'Jojo Maronttinni', 'festa', '2010', 0, 82],
        ['Envolver', 'Anitta', 'festa', '2010', 0, 86],
        ['Show das Poderosas', 'Anitta', 'festa', '2010', 0, 85],
        ['Bang', 'Anitta', 'festa', '2010', 0, 82],
        ['Ragatanga', 'Rouge', 'festa nostalgia', '2000', 1, 88],
        ['Dança da Manivela', 'Asa de Águia', 'festa nostalgia', '90', 0, 80],
        ['Xibom Bombom', 'As Meninas', 'festa nostalgia', '90', 1, 84],
        ['Dança do Vampiro', 'Asa de Águia', 'festa nostalgia', '90', 0, 78],
        ['Ilariê', 'Xuxa', 'festa nostalgia', '80', 0, 85],
        ['Lua de Cristal', 'Xuxa', 'nostalgia romantico', '90', 0, 82],
        ['Cheia de Manias', 'Raça Negra', 'festa romantico nostalgia', '90', 0, 92],
        ['É Tarde Demais', 'Raça Negra', 'sofrencia nostalgia', '90', 0, 88],
        ['Me Apaixonei Pela Pessoa Errada', 'Exaltasamba', 'sofrencia festa', '2000', 0, 85],
        ['Valeu', 'Exaltasamba', 'festa sofrencia', '2000', 0, 82],
        ['Deixa Acontecer', 'Grupo Revelação', 'festa romantico', '2000', 0, 86],
        ['Tá Escrito', 'Grupo Revelação', 'festa nostalgia', '2000', 0, 88],
        ['Velocidade da Luz', 'Revelação', 'festa romantico', '2000', 0, 80],
        ['Pé na Areia', 'Diogo Nogueira', 'festa', '2010', 0, 84],
        ['Deixa Eu Te Amar', 'Agepê', 'festa nostalgia romantico', '80', 0, 82],
        ['Verdade', 'Zeca Pagodinho', 'festa nostalgia', '80', 0, 84],
        ['Deixa a Vida Me Levar', 'Zeca Pagodinho', 'festa nostalgia', '2000', 0, 90],
        ['Malandragem', 'Cássia Eller', 'rock nostalgia', '90', 0, 92],
        ['Por Enquanto', 'Cássia Eller', 'romantico nostalgia', '90', 0, 86],
        ['O Segundo Sol', 'Cássia Eller', 'rock nostalgia', '90', 0, 85],
        ['Exagerado', 'Cazuza', 'rock nostalgia', '80', 0, 90],
        ['Codinome Beija-Flor', 'Cazuza', 'romantico nostalgia', '80', 0, 86],
        ['Pro Dia Nascer Feliz', 'Barão Vermelho', 'rock nostalgia', '80', 0, 88],
        ['Amor Pra Recomeçar', 'Frejat', 'rock romantico', '2000', 0, 84],
        ['Primeiros Erros', 'Capital Inicial', 'rock nostalgia', '2000', 0, 90],
        ['Natasha', 'Capital Inicial', 'rock', '2000', 0, 82],
        ['Tempo Perdido', 'Legião Urbana', 'rock nostalgia', '80', 0, 95],
        ['Pais e Filhos', 'Legião Urbana', 'rock nostalgia', '80', 0, 94],
        ['Será', 'Legião Urbana', 'rock nostalgia', '80', 0, 88],
        ['Eduardo e Mônica', 'Legião Urbana', 'rock nostalgia', '80', 0, 90],
        ['Faroeste Caboclo', 'Legião Urbana', 'rock nostalgia', '80', 0, 86],
        ['Lanterna dos Afogados', 'Os Paralamas do Sucesso', 'rock romantico nostalgia', '80', 0, 88],
        ['Óculos', 'Os Paralamas do Sucesso', 'rock nostalgia', '80', 0, 84],
        ['Meu Erro', 'Os Paralamas do Sucesso', 'rock nostalgia', '80', 0, 85],
        ['Mulher de Fases', 'Raimundos', 'rock nostalgia', '90', 0, 86],
        ['Pelados em Santos', 'Mamonas Assassinas', 'rock festa nostalgia', '90', 0, 90],
        ['Vira-Vira', 'Mamonas Assassinas', 'rock festa nostalgia', '90', 0, 88],
        ['Robocop Gay', 'Mamonas Assassinas', 'rock festa nostalgia', '90', 0, 85],
        ['Céu Azul', 'Charlie Brown Jr.', 'rock', '2010', 0, 88],
        ['Só os Loucos Sabem', 'Charlie Brown Jr.', 'rock romantico', '2000', 0, 90],
        ['Dias de Luta, Dias de Glória', 'Charlie Brown Jr.', 'rock', '2000', 0, 86],
        ['Do Seu Lado', 'Jota Quest', 'romantico rock', '2000', 0, 85],
        ['Fácil', 'Jota Quest', 'romantico rock', '90', 0, 82],
        ['Anna Júlia', 'Los Hermanos', 'rock nostalgia', '90', 0, 88],
        ['Segredos', 'Frejat', 'rock romantico', '2000', 0, 80],
        ['Ainda É Cedo', 'Legião Urbana', 'rock nostalgia', '80', 0, 84],
        ['Epitáfio', 'Titãs', 'rock nostalgia', '2000', 0, 88],
        ['Sonífera Ilha', 'Titãs', 'rock nostalgia festa', '80', 0, 84],
        ['Bete Balanço', 'Barão Vermelho', 'rock nostalgia festa', '80', 0, 84],
        ['Garotos II', 'Leoni', 'rock romantico nostalgia', '80', 0, 82],
        ['Como Eu Quero', 'Kid Abelha', 'rock romantico nostalgia', '80', 0, 86],
        ['Lágrimas e Chuva', 'Kid Abelha', 'rock romantico nostalgia', '80', 0, 84],
        ['Olhar 43', 'RPM', 'rock nostalgia', '80', 0, 84],
        ['Whisky a Go Go', 'Roupa Nova', 'romantico nostalgia festa', '80', 1, 88],
        ['Dona', 'Roupa Nova', 'romantico nostalgia', '80', 1, 86],
        ['A Viagem', 'Roupa Nova', 'romantico nostalgia', '90', 1, 84],
        ['Evidências', 'José Augusto', 'sofrencia romantico nostalgia', '90', 0, 82],
        ['Detalhes', 'Roberto Carlos', 'romantico nostalgia', '80', 0, 88],
        ['Emoções', 'Roberto Carlos', 'romantico nostalgia', '80', 0, 90],
        ['Como É Grande o Meu Amor por Você', 'Roberto Carlos', 'romantico nostalgia', '80', 0, 92],
        ['Outra Vez', 'Roberto Carlos', 'romantico sofrencia nostalgia', '80', 0, 84],
        ['Não Deixe o Samba Morrer', 'Alcione', 'festa nostalgia', '80', 0, 90],
        ['A Loba', 'Alcione', 'sofrencia nostalgia', '2000', 0, 85],
        ['Você Me Vira a Cabeça', 'Alcione', 'sofrencia nostalgia', '80', 0, 84],
        ['O Mundo É um Moinho', 'Cartola', 'nostalgia romantico', '80', 0, 82],
        ['Trem das Onze', 'Demônios da Garoa', 'festa nostalgia', '80', 1, 86],
        ['Aquarela do Brasil', 'Gal Costa', 'nostalgia festa', '80', 0, 82],
        ['País Tropical', 'Jorge Ben Jor', 'festa nostalgia', '80', 0, 88],
        ['Mas, Que Nada!', 'Jorge Ben Jor', 'festa nostalgia', '80', 0, 86],
        ['Chove Chuva', 'Jorge Ben Jor', 'festa nostalgia', '80', 0, 84],
        ['Descobridor dos Sete Mares', 'Tim Maia', 'festa nostalgia', '80', 0, 85],
        ['Azul da Cor do Mar', 'Tim Maia', 'romantico nostalgia', '80', 0, 88],
        ['Não Quero Dinheiro', 'Tim Maia', 'festa nostalgia', '80', 0, 86],
        ['Sozinho', 'Caetano Veloso', 'romantico nostalgia', '90', 0, 86],
        ['Leãozinho', 'Caetano Veloso', 'romantico nostalgia', '80', 0, 82],
        ['Anunciação', 'Alceu Valença', 'festa nostalgia', '80', 0, 88],
        ['La Belle de Jour', 'Alceu Valença', 'festa nostalgia', '80', 0, 84],
        ['Frevo Mulher', 'Zé Ramalho', 'festa nostalgia', '80', 0, 84],
        ['Chão de Giz', 'Zé Ramalho', 'romantico nostalgia', '80', 0, 84],
        ['Tocando em Frente', 'Almir Sater', 'romantico nostalgia', '90', 0, 90],
        ['Romaria', 'Renato Teixeira', 'nostalgia romantico', '80', 0, 84],
        ['Amor Perfeito', 'Cláudia Leitte', 'festa', '2000', 0, 80],
        ['Exttravasa', 'Cláudia Leitte', 'festa', '2000', 0, 80],
        ['Sorte Grande', 'Ivete Sangalo', 'festa nostalgia', '2000', 0, 88],
        ['Festa', 'Ivete Sangalo', 'festa', '2000', 0, 90],
        ['Abalou', 'Ivete Sangalo', 'festa', '2000', 0, 82],
        ['Tempo de Alegria', 'Ivete Sangalo', 'festa', '2010', 0, 84],
        ['Eva', 'Banda Eva', 'festa nostalgia', '90', 0, 86],
        ['Beleza Rara', 'Banda Eva', 'festa nostalgia', '90', 0, 84],
        ['Diga Que Valeu', 'Chiclete com Banana', 'festa nostalgia', '90', 0, 82],
        ['100% Você', 'Chiclete com Banana', 'festa nostalgia', '90', 0, 82],
        ['Coração', 'Psirico', 'festa', '2010', 0, 80],
        ['Lepo Lepo', 'Psirico', 'festa', '2010', 0, 84],
        ['Dança do Quadrado', 'Sharon Acioly', 'festa nostalgia', '2000', 1, 78],
        ['Rebolation', 'Parangolé', 'festa', '2000', 0, 84],
        ['Dança do Créu', 'MC Créu', 'festa nostalgia', '2000', 0, 80],
        ['Bola Rebola', 'Tropkillaz', 'festa', '2010', 1, 80],
        ['Parado no Bailão', 'MC L da Vinte', 'festa', '2010', 1, 82],
        ['Deu Onda', 'MC G15', 'festa', '2010', 0, 84],
        ['Bum Bum Tam Tam', 'MC Fioti', 'festa', '2010', 0, 84],
        ['Baile de Favela', 'MC João', 'festa', '2010', 0, 84],
        ['Olha a Explosão', 'MC Kevinho', 'festa', '2010', 0, 84],
        ['Cheguei', 'Ludmilla', 'festa', '2010', 0, 82],
        ['Hoje', 'Ludmilla', 'festa', '2010', 0, 82],
        ['Não Quero Mais', 'Ludmilla', 'festa sofrencia', '2010', 0, 80],
        ['Deixa de Onda', 'Ludmilla', 'festa', '2010', 1, 80],
        ['Pesadão', 'IZA', 'festa', '2010', 0, 82],
        ['Ginga', 'IZA', 'festa', '2010', 1, 78],
        ['Dona de Mim', 'IZA', 'festa romantico', '2010', 0, 82],
        ['Meu Talismã', 'IZA', 'romantico', '2010', 0, 80],
        ['Ai, Amor', 'Anavitória', 'romantico', '2010', 1, 84],
        ['Trevo (Tu)', 'Anavitória', 'romantico', '2010', 1, 86],
        ['Fica', 'Anavitória', 'romantico', '2010', 1, 84],
        ['Pupila', 'Anavitória', 'romantico', '2010', 1, 84],
        ['Fica Comigo', 'Tiago Iorc', 'romantico', '2010', 0, 82],
        ['Amei Te Ver', 'Tiago Iorc', 'romantico', '2010', 0, 84],
        ['Coisa Linda', 'Tiago Iorc', 'romantico', '2010', 0, 82],
        ['Velha Infância', 'Tribalistas', 'romantico nostalgia', '2000', 1, 88],
        ['Já Sei Namorar', 'Tribalistas', 'romantico festa nostalgia', '2000', 1, 86],
        ['Amor I Love You', 'Marisa Monte', 'romantico', '2000', 1, 86],
        ['Ainda Bem', 'Marisa Monte', 'romantico', '2010', 0, 84],
        ['Beija Eu', 'Marisa Monte', 'romantico nostalgia', '90', 0, 84],
        ['Segue o Seco', 'Marisa Monte', 'romantico nostalgia', '90', 0, 80],
        ['Na Sua Estante', 'Pitty', 'rock romantico', '2000', 0, 86],
        ['Admirável Chip Novo', 'Pitty', 'rock', '2000', 0, 84],
        ['Máscara', 'Pitty', 'rock', '2000', 0, 82],
        ['Equalize', 'Pitty', 'rock romantico', '2000', 0, 82],
        ['Quero Ser Feliz Também', 'Natiruts', 'festa romantico', '2000', 0, 84],
        ['Presente de um Beija-Flor', 'Natiruts', 'romantico', '2000', 0, 82],
        ['Andei Só', 'Natiruts', 'romantico', '2000', 0, 80],
        ['Meu Erro', 'Herbert Vianna', 'rock romantico', '2000', 0, 80],
        ['All Star', 'Nando Reis', 'rock romantico', '2000', 0, 88],
        ['Por Onde Andei', 'Nando Reis', 'rock romantico', '2000', 0, 84],
        ['Relicário', 'Nando Reis', 'rock romantico', '2000', 1, 82],
        ['Dois Rios', 'Skank', 'rock romantico', '2000', 0, 84],
        ['Garota Nacional', 'Skank', 'rock festa nostalgia', '90', 0, 88],
        ['É Uma Partida de Futebol', 'Skank', 'festa nostalgia', '90', 0, 84],
        ['Te Ver', 'Skank', 'rock romantico nostalgia', '90', 0, 82],
        ['Resposta', 'Skank', 'rock romantico', '90', 0, 82],
        ['Mandrake e os Cubanos', 'Skank', 'rock festa', '2000', 0, 78],
        ['Balada do Louco', 'Os Mutantes', 'rock nostalgia', '80', 0, 80],
        ['Ando Meio Desligado', 'Os Mutantes', 'rock nostalgia', '80', 0, 82],
        ['Sweet Child O\' Mine', 'Guns N\' Roses', 'rock internacional nostalgia', '80', 0, 96],
        ['November Rain', 'Guns N\' Roses', 'rock internacional romantico nostalgia', '90', 0, 92],
        ['Don\'t Cry', 'Guns N\' Roses', 'rock internacional romantico nostalgia', '90', 0, 88],
        ['Bohemian Rhapsody', 'Queen', 'rock internacional nostalgia', '80', 1, 98],
        ['Love of My Life', 'Queen', 'rock internacional romantico nostalgia', '80', 0, 92],
        ['We Will Rock You', 'Queen', 'rock internacional festa nostalgia', '80', 1, 90],
        ['Hotel California', 'Eagles', 'rock internacional nostalgia', '80', 0, 94],
        ['Imagine', 'John Lennon', 'internacional romantico nostalgia', '80', 0, 92],
        ['Hey Jude', 'The Beatles', 'internacional nostalgia', '80', 1, 94],
        ['Let It Be', 'The Beatles', 'internacional romantico nostalgia', '80', 0, 90],
        ['Yesterday', 'The Beatles', 'internacional romantico nostalgia', '80', 0, 88],
        ['Creep', 'Radiohead', 'rock internacional nostalgia', '90', 0, 92],
        ['Wonderwall', 'Oasis', 'rock internacional nostalgia', '90', 0, 92],
        ['Zombie', 'The Cranberries', 'rock internacional nostalgia', '90', 0, 90],
        ['Nothing Else Matters', 'Metallica', 'rock internacional romantico nostalgia', '90', 0, 90],
        ['I Don\'t Want to Miss a Thing', 'Aerosmith', 'rock internacional romantico nostalgia', '90', 0, 92],
        ['Always', 'Bon Jovi', 'rock internacional romantico nostalgia', '90', 0, 90],
        ['Livin\' on a Prayer', 'Bon Jovi', 'rock internacional festa nostalgia', '80', 0, 92],
        ['It\'s My Life', 'Bon Jovi', 'rock internacional festa', '2000', 0, 90],
        ['Careless Whisper', 'George Michael', 'internacional romantico nostalgia', '80', 0, 90],
        ['Take On Me', 'a-ha', 'internacional festa nostalgia', '80', 0, 92],
        ['Dancing Queen', 'ABBA', 'internacional festa nostalgia', '80', 1, 92],
        ['Mamma Mia', 'ABBA', 'internacional festa nostalgia', '80', 1, 88],
        ['I Will Survive', 'Gloria Gaynor', 'internacional festa nostalgia', '80', 0, 90],
        ['Stayin\' Alive', 'Bee Gees', 'internacional festa nostalgia', '80', 1, 88],
        ['Billie Jean', 'Michael Jackson', 'internacional festa nostalgia', '80', 0, 94],
        ['Beat It', 'Michael Jackson', 'internacional festa rock nostalgia', '80', 0, 90],
        ['Thriller', 'Michael Jackson', 'internacional festa nostalgia', '80', 0, 90],
        ['Like a Virgin', 'Madonna', 'internacional festa nostalgia', '80', 0, 86],
        ['Material Girl', 'Madonna', 'internacional festa nostalgia', '80', 0, 84],
        ['La Isla Bonita', 'Madonna', 'internacional romantico nostalgia', '80', 0, 86],
        ['My Heart Will Go On', 'Celine Dion', 'internacional romantico nostalgia', '90', 0, 94],
        ['I Will Always Love You', 'Whitney Houston', 'internacional romantico nostalgia', '90', 0, 94],
        ['I Wanna Dance with Somebody', 'Whitney Houston', 'internacional festa nostalgia', '80', 0, 90],
        ['Hero', 'Mariah Carey', 'internacional romantico nostalgia', '90', 0, 86],
        ['All I Want for Christmas Is You', 'Mariah Carey', 'internacional festa nostalgia', '90', 0, 88],
        ['...Baby One More Time', 'Britney Spears', 'internacional festa nostalgia', '90', 0, 90],
        ['Toxic', 'Britney Spears', 'internacional festa', '2000', 0, 88],
        ['I Want It That Way', 'Backstreet Boys', 'internacional romantico nostalgia', '90', 1, 90],
        ['As Long As You Love Me', 'Backstreet Boys', 'internacional romantico nostalgia', '90', 1, 86],
        ['Wannabe', 'Spice Girls', 'internacional festa nostalgia', '90', 1, 90],
        ['Viva La Vida', 'Coldplay', 'rock internacional', '2000', 0, 92],
        ['Yellow', 'Coldplay', 'rock internacional romantico', '2000', 0, 90],
        ['The Scientist', 'Coldplay', 'rock internacional romantico', '2000', 0, 88],
        ['A Sky Full of Stars', 'Coldplay', 'internacional festa', '2010', 0, 88],
        ['Perfect', 'Ed Sheeran', 'internacional romantico', '2010', 0, 94],
        ['Shape of You', 'Ed Sheeran', 'internacional festa', '2010', 0, 92],
        ['Thinking Out Loud', 'Ed Sheeran', 'internacional romantico', '2010', 0, 90],
        ['Someone Like You', 'Adele', 'internacional sofrencia romantico', '2010', 0, 94],
        ['Rolling in the Deep', 'Adele', 'internacional festa', '2010', 0, 92],
        ['Hello', 'Adele', 'internacional sofrencia romantico', '2010', 0, 92],
        ['All of Me', 'John Legend', 'internacional romantico', '2010', 0, 92],
        ['Shallow', 'Lady Gaga', 'internacional romantico', '2010', 1, 94],
        ['Bad Romance', 'Lady Gaga', 'internacional festa', '2000', 0, 90],
        ['Poker Face', 'Lady Gaga', 'internacional festa', '2000', 0, 88],
        ['Uptown Funk', 'Mark Ronson', 'internacional festa', '2010', 1, 90],
        ['Happy', 'Pharrell Williams', 'internacional festa', '2010', 0, 88],
        ['Despacito', 'Luis Fonsi', 'internacional festa', '2010', 1, 92],
        ['Macarena', 'Los del Río', 'internacional festa nostalgia', '90', 1, 88],
        ['La Bamba', 'Ritchie Valens', 'internacional festa nostalgia', '80', 0, 86],
        ['Bailando', 'Enrique Iglesias', 'internacional festa romantico', '2010', 1, 86],
        ['Vivir Mi Vida', 'Marc Anthony', 'internacional festa', '2010', 0, 86],
        ['La Camisa Negra', 'Juanes', 'internacional festa rock', '2000', 0, 84],
        ['A Dios le Pido', 'Juanes', 'internacional romantico rock', '2000', 0, 82],
        ['Sabor a Mí', 'Luis Miguel', 'internacional romantico nostalgia', '90', 0, 82],
        ['La Incondicional', 'Luis Miguel', 'internacional romantico nostalgia', '80', 0, 84],
        ['Estoy Aquí', 'Shakira', 'internacional nostalgia', '90', 0, 86],
        ['Hips Don\'t Lie', 'Shakira', 'internacional festa', '2000', 1, 90],
        ['Waka Waka', 'Shakira', 'internacional festa', '2010', 0, 88],
        ['Whenever, Wherever', 'Shakira', 'internacional festa', '2000', 0, 86],
        ['Chantaje', 'Shakira', 'internacional festa', '2010', 1, 86]
    ];

    /* estilo do catálogo (iTunes/legado) -> climas
       Cobre todos os estilos que existem no catálogo: sem isso, MPB, Gospel,
       Brega, Música Regional, Bolero, Infantil, Clássica e Reggae (2.701
       músicas classificadas) não casavam com nenhum clima. Gospel tem chip
       próprio para não misturar louvor nas sugestões românticas. */
    var STYLE_MOODS = [
        [/sertanejo|country|moda|arrocha|sofrencia/, 'sofrencia sertanejo'],
        [/pagode|samba/, 'festa pagode'],
        [/axe|forro|funk|dance|eletron|electronic|latin/, 'festa'],
        [/rock|metal|punk|grunge|alternativ|indie/, 'rock'],
        [/romantic|bossa|jazz|soul|r b|blues/, 'romantico'],
        [/pop/, 'festa romantico pop'],
        [/gospel/, 'gospel'],
        [/mpb/, 'romantico nostalgia'],
        [/brega/, 'sofrencia festa nostalgia'],
        [/regional|infantil|lambada/, 'festa nostalgia'],
        [/bolero|mariachi/, 'romantico sofrencia nostalgia'],
        [/classica/, 'romantico nostalgia'],
        [/reggae/, 'festa romantico'],
        [/hip hop|rap/, 'festa'],
        [/fado/, 'romantico nostalgia sofrencia']
    ];

    function norm(s) {
        return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
            .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    }

    var hitIndex = null;
    function buildHitIndex(catalog) {
        var byKey = {};
        catalog.forEach(function (song) {
            byKey[norm(song.title) + '|' + norm(song.artist)] = song;
        });
        hitIndex = {};
        HITS.forEach(function (h) {
            var song = byKey[norm(h[0]) + '|' + norm(h[1])];
            if (song) hitIndex[song.id] = { moods: h[2].split(' '), era: h[3], duo: !!h[4], pop: h[5] };
        });
    }

    function songMoods(song, hit) {
        var moods = {};
        if (hit) hit.moods.forEach(function (m) { moods[m] = true; });
        var estilo = norm(song.estilo);
        STYLE_MOODS.forEach(function (pair) {
            if (pair[0].test(estilo)) pair[1].split(' ').forEach(function (m) { moods[m] = true; });
        });
        if (song.idioma && norm(song.idioma) !== 'bra' && norm(song.idioma) !== 'pt' &&
            norm(song.idioma) !== 'portugues') moods.internacional = true;
        else moods.nacional = true;
        return moods;
    }

    /* Favoritos e histórico da conta. O histórico cantado vive no Firebase
       (users/<uid>/history) e a tela do cantor o expõe em
       window.__userHistory; o localStorage é só reserva para antes do
       login/carregamento. Sem isso, o que a pessoa canta nunca chegava
       às sugestões, que liam só o localStorage. */
    function localProfile() {
        var favorites = [], history = {};
        try {
            favorites = JSON.parse(localStorage.getItem('karaoke_party_favorites') || '[]');
            history = JSON.parse(localStorage.getItem('karaoke_party_history') || '{}');
        } catch (e) { /* sem perfil local */ }
        if (window.__userHistory) {
            Object.keys(window.__userHistory).forEach(function (id) {
                history[id] = window.__userHistory[id];
            });
        }
        return { favorites: favorites, history: history };
    }

    function suggest(selection, shuffleSeed) {
        var catalog = window.catalog || [];
        if (!catalog.length) return [];
        if (!hitIndex) buildHitIndex(catalog);
        var queueIds = window.__queueSongIds || {};
        var profile = localProfile();
        var favorites = profile.favorites;
        var history = profile.history;

        var scored = [];
        catalog.forEach(function (song) {
            if (!song.title || !song.artist || song.id === '00000') return;
            if (queueIds[song.id]) return; /* já está na fila */
            var hit = hitIndex[song.id];
            var moods = songMoods(song, hit);
            var score = hit ? hit.pop : 30;

            if (selection.moods.length) {
                var matched = selection.moods.filter(function (m) { return moods[m]; }).length;
                if (!matched) return;
                score += matched * 25;
                /* nacional ou internacional pedido sozinho = só aquele lado;
                   os dois marcados = vale tudo */
                var querNacional = selection.moods.indexOf('nacional') > -1;
                var querInternacional = selection.moods.indexOf('internacional') > -1;
                if (querInternacional && !querNacional && !moods.internacional) return;
                if (querNacional && !querInternacional && !moods.nacional) return;
            }
            if (selection.eras.length) {
                if (hit && selection.eras.indexOf(hit.era) > -1) score += 30;
                else if (hit) score -= 25;
                /* sem época conhecida: neutro, fica atrás dos hits da época */
            }
            if (selection.formats.length === 1 && hit) {
                var wantDuo = selection.formats[0] === 'dupla';
                score += (hit.duo === wantDuo) ? 15 : -15;
            }
            if (favorites.indexOf(song.id) > -1) score += 12;
            if (history[song.id] && history[song.id].count) score += Math.min(12, history[song.id].count * 3);
            /* embaralhamento leve e estável por rodada de "outras ideias" */
            var hash = 0;
            var key = song.id + ':' + shuffleSeed;
            for (var i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % 997;
            score += (hash % 17);
            scored.push({ song: song, score: score });
        });
        scored.sort(function (a, b) { return b.score - a.score; });
        /* variedade de artistas no topo */
        var out = [], perArtist = {};
        for (var i = 0; i < scored.length && out.length < 10; i++) {
            var artist = norm(scored[i].song.artist);
            if ((perArtist[artist] || 0) >= 2) continue;
            perArtist[artist] = (perArtist[artist] || 0) + 1;
            out.push(scored[i].song);
        }
        return out;
    }

    /* ---------- "Pra você": perfil de gosto do aparelho ----------
       Histórico (o que a pessoa canta) pesa mais que favorito. A seção só
       aparece com pelo menos 3 músicas conhecidas no catálogo; abaixo disso
       o diálogo fica idêntico ao de sempre. */
    function forYou(shuffleSeed) {
        var catalog = window.catalog || [];
        if (!catalog.length) return null;
        if (!hitIndex) buildHitIndex(catalog);
        var queueIds = window.__queueSongIds || {};
        var profile = localProfile();
        var favorites = profile.favorites, history = profile.history;

        var byId = {};
        catalog.forEach(function (song) { byId[song.id] = song; });

        /* peso de cada música conhecida: cantar vale mais que favoritar */
        var known = {}; /* id -> peso */
        Object.keys(history).forEach(function (id) {
            var count = history[id] && history[id].count;
            if (count && byId[id]) known[id] = Math.min(count, 5) * 3;
        });
        favorites.forEach(function (id) {
            if (byId[id]) known[id] = (known[id] || 0) + 4;
        });
        var knownIds = Object.keys(known);
        if (knownIds.length < 3) return null;

        /* perfil: participação de cada estilo e artista no que ela conhece */
        var styleWeight = {}, artistWeight = {}, totalWeight = 0;
        knownIds.forEach(function (id) {
            var song = byId[id], w = known[id];
            totalWeight += w;
            var estilo = norm(song.estilo);
            if (estilo) styleWeight[estilo] = (styleWeight[estilo] || 0) + w;
            var artist = norm(song.artist);
            artistWeight[artist] = (artistWeight[artist] || 0) + w;
        });

        /* Suas de sempre: as mais cantadas/favoritas, fora da fila */
        var sempre = knownIds
            .filter(function (id) { return !queueIds[id]; })
            .sort(function (a, b) { return known[b] - known[a]; })
            .slice(0, 3)
            .map(function (id) { return byId[id]; });

        /* Experimentar: músicas novas do perfil, hits curados na frente */
        var scored = [];
        catalog.forEach(function (song) {
            if (!song.title || !song.artist || song.id === '00000') return;
            if (known[song.id] || queueIds[song.id]) return; /* só novidade */
            var styleShare = (styleWeight[norm(song.estilo)] || 0) / totalWeight;
            var artistShare = (artistWeight[norm(song.artist)] || 0) / totalWeight;
            if (!styleShare && !artistShare) return; /* fora do gosto dela */
            var hit = hitIndex[song.id];
            var score = styleShare * 60 + artistShare * 40 +
                (hit ? (hit.pop - 30) * 0.5 : 0);
            var hash = 0, key = song.id + ':pra-voce:' + shuffleSeed;
            for (var i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % 997;
            score += (hash % 17);
            scored.push({ song: song, score: score });
        });
        scored.sort(function (a, b) { return b.score - a.score; });
        /* variedade: máx. 2 por artista e 4 por estilo, para o perfil
           misto (ex.: sertanejo + pagode) aparecer inteiro na lista */
        var novas = [], perArtist = {}, perStyle = {};
        for (var i = 0; i < scored.length && novas.length < 7; i++) {
            var artist = norm(scored[i].song.artist);
            var estilo = norm(scored[i].song.estilo);
            if ((perArtist[artist] || 0) >= 2) continue;
            if ((perStyle[estilo] || 0) >= 4) continue;
            perArtist[artist] = (perArtist[artist] || 0) + 1;
            perStyle[estilo] = (perStyle[estilo] || 0) + 1;
            novas.push(scored[i].song);
        }
        if (!sempre.length && !novas.length) return null;
        return { sempre: sempre, novas: novas };
    }

    /* ---------- UI ---------- */
    var selection = { moods: [], eras: [], formats: [] };
    var shuffleSeed = 0;

    function chipGroup(title, options, key) {
        var wrap = document.createElement('div');
        wrap.className = 'suggest-group';
        var heading = document.createElement('h3');
        heading.textContent = title;
        wrap.appendChild(heading);
        var row = document.createElement('div');
        row.className = 'suggest-chips';
        options.forEach(function (opt) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'suggest-chip';
            btn.textContent = opt.label;
            btn.setAttribute('aria-pressed', 'false');
            btn.onclick = function () {
                var idx = selection[key].indexOf(opt.id);
                if (idx > -1) selection[key].splice(idx, 1);
                else selection[key].push(opt.id);
                btn.classList.toggle('selected', idx === -1);
                btn.setAttribute('aria-pressed', idx === -1 ? 'true' : 'false');
            };
            row.appendChild(btn);
        });
        wrap.appendChild(row);
        return wrap;
    }


    function songRow(song) {
        var row = document.createElement('div');
        row.className = 'suggest-song';
        var info = document.createElement('div');
        info.className = 'suggest-song-info';
        var title = document.createElement('strong');
        title.textContent = song.title;
        var artist = document.createElement('span');
        artist.textContent = song.artist;
        info.append(title, artist);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'singer-flow-button singer-flow-primary suggest-request';
        btn.textContent = 'Pedir';
        btn.setAttribute('aria-label', 'Pedir ' + song.title);
        btn.onclick = function () {
            closeDialog();
            if (typeof window.requestSong === 'function') {
                window.requestSong(song.id, song.title, song.artist);
            }
        };
        row.append(info, btn);
        return row;
    }

    function forYouSection() {
        var data = forYou(shuffleSeed);
        if (!data) return null;
        var wrap = document.createElement('div');
        wrap.className = 'suggest-foryou';
        var heading = document.createElement('h3');
        heading.textContent = 'Pra você, baseado no que você canta';
        wrap.appendChild(heading);
        [['Suas de sempre', data.sempre],
         ['Pra você experimentar', data.novas]].forEach(function (pair) {
            if (!pair[1].length) return;
            var sub = document.createElement('h4');
            sub.className = 'suggest-foryou-sub';
            sub.textContent = pair[0];
            wrap.appendChild(sub);
            var list = document.createElement('div');
            list.className = 'suggest-results suggest-foryou-list';
            pair[1].forEach(function (song) { list.appendChild(songRow(song)); });
            wrap.appendChild(list);
        });
        return wrap;
    }

    function renderResults(container) {
        container.replaceChildren();
        var songs = suggest(selection, shuffleSeed);
        if (!songs.length) {
            var empty = document.createElement('p');
            empty.className = 'suggest-empty';
            empty.textContent = (window.catalog && window.catalog.length)
                ? 'Não achei sugestões com essas escolhas. Tente marcar mais opções.'
                : 'O catálogo ainda está carregando. Tente de novo em instantes.';
            container.appendChild(empty);
            return;
        }
        songs.forEach(function (song) { container.appendChild(songRow(song)); });
    }

    function overlay() { return document.getElementById('suggestOverlay'); }
    function isOpen() { var o = overlay(); return Boolean(o && !o.hidden); }

    var lastFocus = null;
    var savedScrollY = 0;

    function closeDialog() {
        var o = overlay();
        if (!o || o.hidden) return;
        o.hidden = true;
        document.body.classList.remove('suggest-open');
        document.documentElement.style.removeProperty('overflow');
        if (Math.abs(window.scrollY - savedScrollY) > 2) window.scrollTo(0, savedScrollY);
        if (lastFocus && document.contains(lastFocus)) {
            try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* foco é cortesia */ }
        }
        lastFocus = null;
    }

    /* Overlay fixo próprio em vez de <dialog> nativo: no Safari do iPhone
       o dialog absoluto descolava do backdrop ao rolar a página atrás e
       sobrepunha "como fantasma". Tocar no fundo fecha, Escape fecha, a
       página atrás fica travada e volta a rolar/clicar ao fechar. */
    var overlayWired = false;
    function wireOverlay(o) {
        if (overlayWired || !o) return;
        overlayWired = true;
        o.addEventListener('click', function (e) {
            if (e.target === o) closeDialog();
        });
        o.addEventListener('touchmove', function (e) {
            if (!e.target.closest('#suggestBody')) e.preventDefault();
        }, { passive: false });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && isOpen()) closeDialog();
        });
    }

    function open() {
        var o = overlay();
        if (!o || isOpen()) return;
        var body = document.getElementById('suggestBody');
        body.replaceChildren();
        selection = { moods: [], eras: [], formats: [] };
        shuffleSeed = 0;

        var intro = document.createElement('p');
        intro.className = 'suggest-intro';
        intro.textContent = 'Pode escolher quantas quiser, até todas — cada escolha muda as sugestões.';
        body.appendChild(intro);
        var praVoce = forYouSection();
        if (praVoce) body.appendChild(praVoce);
        body.appendChild(chipGroup('Qual o clima de hoje?', MOODS, 'moods'));
        body.appendChild(chipGroup('Que época?', ERAS, 'eras'));
        body.appendChild(chipGroup('Sozinho ou em dupla?', FORMATS, 'formats'));

        var actions = document.createElement('div');
        actions.className = 'singer-flow-actions';
        var skip = document.createElement('button');
        skip.type = 'button';
        skip.className = 'singer-flow-button';
        skip.textContent = 'Pular';
        skip.onclick = closeDialog;
        var go = document.createElement('button');
        go.type = 'button';
        go.className = 'singer-flow-button singer-flow-primary';
        go.textContent = 'Ver sugestões';
        actions.append(skip, go);
        body.appendChild(actions);

        var results = document.createElement('div');
        results.className = 'suggest-results';
        results.hidden = true;
        body.appendChild(results);

        var more = document.createElement('button');
        more.type = 'button';
        more.className = 'singer-flow-button singer-flow-extra';
        more.textContent = 'Outras ideias';
        more.hidden = true;
        more.onclick = function () { shuffleSeed++; renderResults(results); };
        body.appendChild(more);

        var jaMostrou = false;
        go.onclick = function () {
            /* "Atualizar sugestões" avança o embaralhamento, senão devolve
               a mesma lista (era o bug: só "Outras ideias" mudava) */
            if (jaMostrou) shuffleSeed++;
            jaMostrou = true;
            results.hidden = false;
            more.hidden = false;
            go.textContent = 'Atualizar sugestões';
            renderResults(results);
            /* Rola só o corpo da folha: scrollIntoView rolava também a
               página atrás do modal no Safari e deslocava a folha. */
            body.scrollTo({ top: results.offsetTop - 8, behavior: 'smooth' });
        };

        wireOverlay(o);
        lastFocus = document.activeElement;
        savedScrollY = window.scrollY;
        body.scrollTop = 0;
        o.hidden = false;
        document.body.classList.add('suggest-open');
        document.documentElement.style.overflow = 'hidden';
        var closeButton = o.querySelector('.suggest-close');
        if (closeButton) {
            try { closeButton.focus({ preventScroll: true }); } catch (e) { /* sem foco forçado */ }
        }
    }

    /* Abre uma vez por festa, depois do login e com o catálogo carregado.
       Nunca bloqueia: dá para pular e voltar pelo botão na busca. */
    function maybeAutoOpen() {
        try {
            var room = new URLSearchParams(window.location.search).get('room') ||
                new URLSearchParams(window.location.search).get('sala');
            if (!room || !window.catalog || !window.catalog.length) return;
            var key = 'karaoke_suggest_seen_' + room.toUpperCase();
            if (sessionStorage.getItem(key)) return;
            sessionStorage.setItem(key, '1');
            setTimeout(function () {
                var whatsapp = document.getElementById('whatsappOverlay');
                if (whatsapp && whatsapp.style.display === 'flex') return;
                if (document.querySelector('dialog[open]')) return;
                if (document.querySelector('.driver-overlay, .kp-notice-layer, .mobile-install-card')) return;
                open();
            }, 1200);
        } catch (e) { /* sessão sem storage: só pelo botão */ }
    }

    window.KaraokeSuggest = { open: open, close: closeDialog, isOpen: isOpen, maybeAutoOpen: maybeAutoOpen };
})();
