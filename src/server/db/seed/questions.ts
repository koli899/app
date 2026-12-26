/**
 * Seed questions for BrainRot.
 *
 * Each entry maps onto the `questions` table:
 *  - t   -> question.text
 *  - a   -> correct_answer
 *  - w   -> incorrect_answers (exactly 3, shuffled into the options by the API)
 *  - c   -> category
 *  - d   -> difficulty
 *  - e   -> explanation (shown after the answer as a quick fun fact)
 *  - img -> file name inside ./images, stored in the DB as a base64 data URI
 *  - alt -> image description for screen readers
 *
 * The app never imports this file: it is only read by `npm run db:seed` to fill
 * the database. Categories are free text and match the Category union in
 * src/types.
 */
export type SeedDifficulty='easy'|'medium'|'hard';

import {EXTRA_QUESTIONS} from './questions.extra';

export interface SeedQuestion{
 t:string;
 a:string;
 w:[string,string,string];
 c:string;
 d:SeedDifficulty;
 e?:string;
 img?:string;
 alt?:string;
}

export const QUESTIONS:SeedQuestion[]=[
 // ---- Picture round --------------------------------------------------------
 {t:'Which city is this landmark in?',a:'Paris',w:['London','Rome','Berlin'],c:'Geography',d:'easy',e:'It was built for the 1889 World Fair in France.',img:'eiffel-tower.svg',alt:'A tall iron tower'},
 {t:'In which city does this monument stand?',a:'Agra',w:['Delhi','Jaipur','Mumbai'],c:'Geography',d:'medium',e:'Shah Jahan built it as a tomb for his wife Mumtaz Mahal.',img:'taj-mahal.svg',alt:'A white domed monument'},
 {t:'This statue was a gift to the USA from which country?',a:'France',w:['United Kingdom','Spain','Italy'],c:'History',d:'medium',e:'France gave it to America in 1886.',img:'statue-of-liberty.svg',alt:'A green statue holding a torch'},
 {t:'In which country would you find these pyramids?',a:'Egypt',w:['Mexico','Sudan','Peru'],c:'Geography',d:'easy',e:'The Great Pyramid of Giza is over 4,500 years old.',img:'great-pyramid.svg',alt:'A pyramid in the desert'},
 {t:'In which country is this very long wall?',a:'China',w:['India','Japan','Mongolia'],c:'Geography',d:'easy',img:'great-wall.svg',alt:'A long wall over hills'},
 {t:'Which animal is this?',a:'Red panda',w:['Fox','Raccoon','Ferret'],c:'Animals',d:'medium',e:'Despite the name, red pandas are not close relatives of giant pandas.',img:'red-panda.svg',alt:'A reddish animal in a tree'},
 {t:'Which bird is this?',a:'Penguin',w:['Puffin','Pelican','Pigeon'],c:'Animals',d:'easy',e:'Penguins cannot fly, but they swim brilliantly.',img:'penguin.svg',alt:'A bird standing on ice'},
 {t:'Which animal is this?',a:'Chameleon',w:['Gecko','Iguana','Salamander'],c:'Animals',d:'easy',e:'Chameleons change colour mostly to talk to each other and to manage heat.',img:'chameleon.svg',alt:'A colourful lizard on a branch'},
 {t:'Which instrument is this?',a:'Violin',w:['Viola','Cello','Guitar'],c:'Music',d:'easy',e:'A violin has four strings and is played with a bow.',img:'violin.svg',alt:'A wooden string instrument with a bow'},
 {t:'Which instrument is this?',a:'Piano',w:['Organ','Harp','Accordion'],c:'Music',d:'easy',e:'A standard piano has 88 keys.',img:'grand-piano.svg',alt:'A large keyboard instrument'},
 {t:'This dish is most associated with which country?',a:'Japan',w:['China','Thailand','Korea'],c:'Food',d:'easy',e:'Sushi began as a clever way of preserving fish with rice.',img:'sushi.svg',alt:'A plate of rice rolls'},
 {t:'This food originated in which country?',a:'Italy',w:['Greece','France','Spain'],c:'Food',d:'easy',e:'It is named after an Italian queen.',img:'pizza.svg',alt:'A round baked dish'},
 {t:'How many colours are in this rainbow?',a:'7',w:['5','6','8'],c:'General Knowledge',d:'easy',e:'Red, orange, yellow, green, blue, indigo and violet.',img:'rainbow.svg',alt:'A colourful arc in the sky'},
 {t:'What is this flying object called?',a:'Hot air balloon',w:['Airship','Paraglider','Blimp'],c:'General Knowledge',d:'easy',e:'It rises because warm air is lighter than cool air.',img:'hot-air-balloon.svg',alt:'A balloon floating in the sky'},
 {t:'Whose flag is this?',a:'Japan',w:['South Korea','Bangladesh','Palau'],c:'Geography',d:'easy',e:'A red disc on a white field is the flag of Japan.',img:'flag-japan.svg',alt:'A national flag'},
 {t:'How many sides does this shape have?',a:'6',w:['5','7','8'],c:'General Knowledge',d:'easy',e:'A hexagon has six sides, just like the cells of a honeycomb.',img:'hexagon.svg',alt:'A geometric shape'},
 {t:'What time does this clock show?',a:'3:00',w:['9:00','12:15','6:00'],c:'General Knowledge',d:'medium',e:'The short hand points at 3 and the long hand at 12.',img:'clock-three.svg',alt:'An analogue clock'},

 // ---- Science --------------------------------------------------------------
 {t:'Which planet is known as the Red Planet?',a:'Mars',w:['Venus','Jupiter','Mercury'],c:'Science',d:'easy',e:'Iron oxide dust gives Mars its rusty colour.'},
 {t:'Which gas do plants absorb for photosynthesis?',a:'Carbon dioxide',w:['Oxygen','Nitrogen','Helium'],c:'Science',d:'easy'},
 {t:'What is the chemical symbol for gold?',a:'Au',w:['Ag','Gd','Go'],c:'Science',d:'medium',e:'It comes from the Latin word aurum.'},
 {t:'How many bones are in the adult human body?',a:'206',w:['186','226','246'],c:'Science',d:'medium',e:'Babies are born with about 300 bones that fuse together as they grow.'},
 {t:'What is the largest organ of the human body?',a:'Skin',w:['Liver','Lungs','Brain'],c:'Science',d:'medium'},
 {t:'Which gas is the most abundant in Earth\u2019s atmosphere?',a:'Nitrogen',w:['Oxygen','Carbon dioxide','Hydrogen'],c:'Science',d:'medium',e:'About 78% of the air around us is nitrogen.'},
 {t:'Which planet is the hottest in our solar system?',a:'Venus',w:['Mercury','Mars','Jupiter'],c:'Science',d:'medium',e:'Venus traps heat under a thick blanket of carbon dioxide.'},
 {t:'What is the hardest natural substance on Earth?',a:'Diamond',w:['Gold','Quartz','Granite'],c:'Science',d:'easy'},
 {t:'Which vitamin does our body make from sunlight?',a:'Vitamin D',w:['Vitamin C','Vitamin A','Vitamin B12'],c:'Science',d:'easy'},
 {t:'What is the study of plants called?',a:'Botany',w:['Zoology','Geology','Ecology'],c:'Science',d:'medium'},
 {t:'How many teeth does a typical adult human have?',a:'32',w:['28','30','36'],c:'Science',d:'easy',e:'That count includes the four wisdom teeth.'},
 {t:'Which metal is liquid at room temperature?',a:'Mercury',w:['Iron','Aluminium','Silver'],c:'Science',d:'medium'},
 {t:'Through which material does sound travel fastest?',a:'Solids',w:['Air','Water','A vacuum'],c:'Science',d:'medium',e:'Sound travels faster when the particles are packed closer together.'},
 {t:'How many chambers does the human heart have?',a:'4',w:['2','3','5'],c:'Science',d:'easy'},
 {t:'What is the centre of an atom called?',a:'Nucleus',w:['Electron','Proton shell','Core'],c:'Science',d:'medium'},
 {t:'Which planet is famous for its bright rings?',a:'Saturn',w:['Jupiter','Uranus','Neptune'],c:'Science',d:'easy'},
 {t:'What do bees collect from flowers?',a:'Nectar',w:['Sap','Water','Pollen only'],c:'Science',d:'easy',e:'Bees turn nectar into honey inside their hive.'},
 {t:'Which is the largest animal on Earth?',a:'Blue whale',w:['Elephant','Giraffe','Orca'],c:'Science',d:'easy',e:'A blue whale\u2019s heart can weigh as much as a small car.'},
 {t:'Animals that eat only plants are called what?',a:'Herbivores',w:['Carnivores','Omnivores','Insectivores'],c:'Science',d:'easy'},
 {t:'Which part of a plant makes food using sunlight?',a:'Leaf',w:['Root','Stem','Flower'],c:'Science',d:'easy',e:'Leaves use sunlight, water and carbon dioxide in photosynthesis.'},

 // ---- Geography ------------------------------------------------------------
 {t:'What is the capital of Australia?',a:'Canberra',w:['Sydney','Melbourne','Perth'],c:'Geography',d:'medium',e:'Canberra was purpose-built as a compromise between Sydney and Melbourne.'},
 {t:'What is the largest continent by area?',a:'Asia',w:['Africa','Europe','North America'],c:'Geography',d:'easy'},
 {t:'Mount Everest lies in which mountain range?',a:'Himalayas',w:['Andes','Alps','Rockies'],c:'Geography',d:'easy'},
 {t:'Which is the longest river in Africa?',a:'Nile',w:['Congo','Niger','Zambezi'],c:'Geography',d:'medium'},
 {t:'Which country has the largest population in the world?',a:'India',w:['China','USA','Indonesia'],c:'Geography',d:'medium',e:'India moved ahead of China in 2023.'},
 {t:'What is the capital of Canada?',a:'Ottawa',w:['Toronto','Vancouver','Montreal'],c:'Geography',d:'medium'},
 {t:'What is the largest hot desert in the world?',a:'Sahara',w:['Gobi','Kalahari','Atacama'],c:'Geography',d:'easy'},
 {t:'Which country is shaped like a boot?',a:'Italy',w:['Greece','Portugal','Norway'],c:'Geography',d:'easy'},
 {t:'What is the smallest country in the world?',a:'Vatican City',w:['Monaco','San Marino','Liechtenstein'],c:'Geography',d:'medium'},
 {t:'Which is the largest ocean on Earth?',a:'Pacific',w:['Atlantic','Indian','Arctic'],c:'Geography',d:'easy'},
 {t:'Kangaroos are native to which country?',a:'Australia',w:['New Zealand','South Africa','Brazil'],c:'Geography',d:'easy'},
 {t:'On which continent is the Sahara Desert?',a:'Africa',w:['Asia','Australia','South America'],c:'Geography',d:'easy'},
 {t:'Which is the largest country in the world by area?',a:'Russia',w:['Canada','China','USA'],c:'Geography',d:'easy'},
 {t:'What is the capital of India?',a:'New Delhi',w:['Mumbai','Kolkata','Chennai'],c:'Geography',d:'easy'},
 {t:'Which country is called the Land of the Rising Sun?',a:'Japan',w:['China','Thailand','Korea'],c:'Geography',d:'easy'},
 {t:'Which is the coldest continent?',a:'Antarctica',w:['Europe','Asia','North America'],c:'Geography',d:'easy'},
 {t:'What is the tallest waterfall in the world?',a:'Angel Falls',w:['Niagara Falls','Victoria Falls','Iguazu Falls'],c:'Geography',d:'hard',e:'Angel Falls in Venezuela drops about 979 metres.'},
 {t:'How many continents are there on Earth?',a:'7',w:['5','6','8'],c:'Geography',d:'easy'},
 {t:'The Great Barrier Reef lies off which country?',a:'Australia',w:['Indonesia','Philippines','Brazil'],c:'Geography',d:'easy'},
 {t:'Which strait separates Asia from North America?',a:'Bering Strait',w:['Strait of Gibraltar','Bosphorus','Strait of Malacca'],c:'Geography',d:'hard'},
 {t:'Which is the largest US state by area?',a:'Alaska',w:['Texas','California','Montana'],c:'Geography',d:'medium'},

 // ---- History --------------------------------------------------------------
 {t:'In which year did India gain independence?',a:'1947',w:['1942','1950','1952'],c:'History',d:'medium'},
 {t:'Which civilization built Machu Picchu?',a:'Inca',w:['Aztec','Maya','Olmec'],c:'History',d:'medium'},
 {t:'Who was the first person to walk on the Moon?',a:'Neil Armstrong',w:['Buzz Aldrin','Yuri Gagarin','Michael Collins'],c:'History',d:'easy',e:'Apollo 11 landed on the Moon in July 1969.'},
 {t:'Who was the first President of the United States?',a:'George Washington',w:['Abraham Lincoln','Thomas Jefferson','John Adams'],c:'History',d:'easy'},
 {t:'In which year did World War II end?',a:'1945',w:['1939','1941','1948'],c:'History',d:'easy'},
 {t:'In which year did the Titanic sink?',a:'1912',w:['1905','1918','1920'],c:'History',d:'medium'},
 {t:'Who reached the Americas in 1492?',a:'Christopher Columbus',w:['Vasco da Gama','Ferdinand Magellan','Amerigo Vespucci'],c:'History',d:'easy'},
 {t:'In which country did the Renaissance begin?',a:'Italy',w:['France','England','Greece'],c:'History',d:'medium'},
 {t:'Who was the first woman to win a Nobel Prize?',a:'Marie Curie',w:['Mother Teresa','Rosalind Franklin','Ada Lovelace'],c:'History',d:'medium',e:'She won in Physics in 1903 and Chemistry in 1911.'},
 {t:'Who was the first Prime Minister of India?',a:'Jawaharlal Nehru',w:['Mahatma Gandhi','Sardar Patel','Rajendra Prasad'],c:'History',d:'easy'},
 {t:'Who led India\u2019s non-violent freedom movement?',a:'Mahatma Gandhi',w:['Bhagat Singh','Subhas Chandra Bose','Jawaharlal Nehru'],c:'History',d:'easy'},
 {t:'Who was the first human to travel into space?',a:'Yuri Gagarin',w:['Neil Armstrong','Alan Shepard','John Glenn'],c:'History',d:'medium',e:'Gagarin orbited Earth in 1961.'},
 {t:'Which ancient city was buried by the eruption of Mount Vesuvius?',a:'Pompeii',w:['Rome','Athens','Carthage'],c:'History',d:'medium'},
 {t:'Who was the first Emperor of Rome?',a:'Augustus',w:['Julius Caesar','Nero','Constantine'],c:'History',d:'hard'},
 {t:'Which wall divided a German city until 1989?',a:'Berlin Wall',w:['Great Wall','Hadrian\u2019s Wall','Western Wall'],c:'History',d:'easy'},
 {t:'In which year did World War I begin?',a:'1914',w:['1912','1918','1920'],c:'History',d:'medium'},
 {t:'Which empire built the Colosseum?',a:'Roman Empire',w:['Greek Empire','Ottoman Empire','Persian Empire'],c:'History',d:'easy'},
 {t:'Who was the main author of the American Declaration of Independence?',a:'Thomas Jefferson',w:['George Washington','Benjamin Franklin','John Adams'],c:'History',d:'medium'},
 {t:'In which year did the French Revolution begin?',a:'1789',w:['1776','1804','1815'],c:'History',d:'medium'},
 {t:'Which ship carried the Pilgrims to America?',a:'Mayflower',w:['Santa Maria','HMS Beagle','Endeavour'],c:'History',d:'medium'},
 {t:'Who was known as the Iron Lady?',a:'Margaret Thatcher',w:['Queen Victoria','Indira Gandhi','Angela Merkel'],c:'History',d:'medium'},
 {t:'The Industrial Revolution began in which country?',a:'Britain',w:['France','Germany','USA'],c:'History',d:'medium'},
 {t:'In which year was the Magna Carta sealed?',a:'1215',w:['1066','1314','1492'],c:'History',d:'hard'},

 // ---- Sports ---------------------------------------------------------------
 {t:'How many players from one football team are on the pitch?',a:'11',w:['9','10','12'],c:'Sports',d:'easy'},
 {t:'Which country hosted the 2016 Summer Olympics?',a:'Brazil',w:['China','United Kingdom','Japan'],c:'Sports',d:'medium'},
 {t:'In cricket, how many runs is a ball hit over the boundary without bouncing worth?',a:'6',w:['4','5','8'],c:'Sports',d:'easy'},
 {t:'How many players from one basketball team are on the court?',a:'5',w:['6','7','4'],c:'Sports',d:'easy'},
 {t:'In tennis, what is a score of zero called?',a:'Love',w:['Nil','Duck','Blank'],c:'Sports',d:'medium'},
 {t:'How often are the Summer Olympics held?',a:'Every 4 years',w:['Every 2 years','Every 3 years','Every 5 years'],c:'Sports',d:'easy'},
 {t:'Which sport is played with a shuttlecock?',a:'Badminton',w:['Tennis','Squash','Table tennis'],c:'Sports',d:'easy'},
 {t:'How many rings are on the Olympic flag?',a:'5',w:['4','6','7'],c:'Sports',d:'easy'},
 {t:'How many squares are there on a chessboard?',a:'64',w:['36','81','100'],c:'Sports',d:'easy'},
 {t:'Which country won the 2022 FIFA World Cup?',a:'Argentina',w:['France','Brazil','Germany'],c:'Sports',d:'medium'},
 {t:'How many holes are in a standard round of golf?',a:'18',w:['9','12','24'],c:'Sports',d:'easy'},
 {t:'In cricket, how many balls are bowled in one over?',a:'6',w:['4','5','8'],c:'Sports',d:'easy'},
 {t:'How many points is a touchdown worth in American football?',a:'6',w:['3','5','7'],c:'Sports',d:'medium'},
 {t:'In which sport would you perform a slam dunk?',a:'Basketball',w:['Volleyball','Handball','Netball'],c:'Sports',d:'easy'},
 {t:'Which surface is the Wimbledon tennis tournament played on?',a:'Grass',w:['Clay','Hard court','Carpet'],c:'Sports',d:'medium'},
 {t:'Cricket originated in which country?',a:'England',w:['India','Australia','South Africa'],c:'Sports',d:'medium'},
 {t:'How many players are in a rugby union team on the pitch?',a:'15',w:['11','13','7'],c:'Sports',d:'hard'},
 {t:'In which sport is the term "birdie" used?',a:'Golf',w:['Tennis','Cricket','Boxing'],c:'Sports',d:'medium'},

 // ---- Technology -----------------------------------------------------------
 {t:'What does CPU stand for?',a:'Central Processing Unit',w:['Central Process Unit','Computer Personal Unit','Core Power Unit'],c:'Technology',d:'easy'},
 {t:'Which language is used to style web pages?',a:'CSS',w:['HTML','SQL','Python'],c:'Technology',d:'easy'},
 {t:'What does HTTP stand for?',a:'HyperText Transfer Protocol',w:['High Transfer Text Process','HyperText Transmission Program','Host Text Transfer Protocol'],c:'Technology',d:'medium'},
 {t:'What does "www" stand for?',a:'World Wide Web',w:['World Web Wide','Wide World Web','Web World Wide'],c:'Technology',d:'easy'},
 {t:'Which company makes the iPhone?',a:'Apple',w:['Samsung','Google','Nokia'],c:'Technology',d:'easy'},
 {t:'What does "AI" stand for?',a:'Artificial Intelligence',w:['Automated Input','Advanced Internet','Applied Informatics'],c:'Technology',d:'easy'},
 {t:'Which company develops Windows?',a:'Microsoft',w:['Apple','Google','IBM'],c:'Technology',d:'easy'},
 {t:'What does "URL" stand for?',a:'Uniform Resource Locator',w:['Universal Reference Link','Uniform Retrieval Language','United Resource Line'],c:'Technology',d:'medium'},
 {t:'What does "RAM" stand for?',a:'Random Access Memory',w:['Read Access Memory','Rapid Access Module','Runtime Array Memory'],c:'Technology',d:'medium'},
 {t:'Who is known as the father of the computer?',a:'Charles Babbage',w:['Alan Turing','Bill Gates','Tim Berners-Lee'],c:'Technology',d:'medium'},
 {t:'What does HTML stand for?',a:'HyperText Markup Language',w:['HyperText Machine Language','High Text Markup Language','Hyper Transfer Markup Language'],c:'Technology',d:'easy'},
 {t:'What does PDF stand for?',a:'Portable Document Format',w:['Personal Data File','Printed Document File','Public Document Format'],c:'Technology',d:'medium'},
 {t:'Which company created the Android operating system?',a:'Google',w:['Apple','Microsoft','Nokia'],c:'Technology',d:'easy'},
 {t:'What does OS stand for?',a:'Operating System',w:['Online Server','Open Source','Output System'],c:'Technology',d:'easy'},
 {t:'What does USB stand for?',a:'Universal Serial Bus',w:['United Serial Bus','Universal System Board','Unified Serial Bridge'],c:'Technology',d:'medium'},
 {t:'What does a Wi-Fi connection let you do?',a:'Access the internet wirelessly',w:['Charge your phone faster','Print documents','Cool your device'],c:'Technology',d:'easy'},
 {t:'Which language adds interactivity to web pages?',a:'JavaScript',w:['SQL','HTML','CSS'],c:'Technology',d:'medium'},
 {t:'What is a computer "bug"?',a:'An error in a program',w:['A virus','A piece of hardware','A type of cable'],c:'Technology',d:'easy'},

 // ---- Business -------------------------------------------------------------
 {t:'What does ROI stand for?',a:'Return on Investment',w:['Rate of Inflation','Revenue over Income','Risk of Interest'],c:'Business',d:'medium'},
 {t:'What is a company\u2019s total income before expenses called?',a:'Revenue',w:['Profit','Equity','Margin'],c:'Business',d:'medium',e:'Profit is what is left after expenses are subtracted.'},
 {t:'What does CEO stand for?',a:'Chief Executive Officer',w:['Chief Election Officer','Central Executive Officer','Chief Equipment Officer'],c:'Business',d:'easy'},
 {t:'In markets, a steadily rising market is called a what?',a:'Bull market',w:['Bear market','Flat market','Dead market'],c:'Business',d:'medium'},
 {t:'What does IPO stand for?',a:'Initial Public Offering',w:['Internal Profit Option','Instant Purchase Order','Income Per Owner'],c:'Business',d:'hard'},
 {t:'What is the currency of Japan?',a:'Yen',w:['Yuan','Won','Ringgit'],c:'Business',d:'easy'},
 {t:'Which company owns Instagram?',a:'Meta',w:['Google','Twitter','Snap'],c:'Business',d:'medium'},
 {t:'What does GDP stand for?',a:'Gross Domestic Product',w:['General Domestic Price','Gross Development Plan','Global Domestic Product'],c:'Business',d:'medium'},
 {t:'What does B2B mean in business?',a:'Business to Business',w:['Back to Basics','Buy to Build','Brand to Brand'],c:'Business',d:'medium'},
 {t:'What is a "startup"?',a:'A newly founded company',w:['A closed company','A large corporation','A government office'],c:'Business',d:'easy'},
 {t:'What is profit?',a:'Money left after subtracting costs from income',w:['Total sales','A type of tax','A bank loan'],c:'Business',d:'easy'},
 {t:'Which Indian city is a major IT hub?',a:'Bengaluru',w:['Jaipur','Kanpur','Nagpur'],c:'Business',d:'easy'},

 // ---- General Knowledge ----------------------------------------------------
 {t:'What is the national animal of India?',a:'Tiger',w:['Lion','Elephant','Leopard'],c:'General Knowledge',d:'easy'},
 {t:'How many days are in a leap year?',a:'366',w:['365','367','364'],c:'General Knowledge',d:'easy'},
 {t:'How many minutes are in a day?',a:'1440',w:['60','360','720'],c:'General Knowledge',d:'medium'},
 {t:'Which is the largest planet in our solar system?',a:'Jupiter',w:['Saturn','Earth','Neptune'],c:'General Knowledge',d:'easy'},
 {t:'How many legs does a spider have?',a:'8',w:['6','10','12'],c:'General Knowledge',d:'easy'},
 {t:'What is the plural of "cactus"?',a:'Cacti',w:['Cactuses','Cactis','Cactu'],c:'General Knowledge',d:'medium',e:'"Cacti" is the classic plural; "cactuses" is also accepted.'},
 {t:'How many zeros are in one million?',a:'6',w:['5','7','9'],c:'General Knowledge',d:'medium'},
 {t:'What colour is a ruby?',a:'Red',w:['Blue','Green','Yellow'],c:'General Knowledge',d:'easy'},
 {t:'How many pieces does each player start with in chess?',a:'16',w:['8','12','20'],c:'General Knowledge',d:'medium'},
 {t:'At sea level, at what temperature does water boil?',a:'100 degrees Celsius',w:['90 degrees Celsius','110 degrees Celsius','80 degrees Celsius'],c:'General Knowledge',d:'easy'},
 {t:'Which month can have 29 days?',a:'February',w:['January','March','April'],c:'General Knowledge',d:'easy'},
 {t:'What is the tallest animal in the world?',a:'Giraffe',w:['Elephant','Camel','Horse'],c:'General Knowledge',d:'easy'},
 {t:'How many days are there in a fortnight?',a:'14',w:['7','10','21'],c:'General Knowledge',d:'medium'},
 {t:'What is a group of lions called?',a:'A pride',w:['A herd','A pack','A flock'],c:'General Knowledge',d:'medium'},
 {t:'What is the study of stars called?',a:'Astronomy',w:['Astrology','Geology','Meteorology'],c:'General Knowledge',d:'medium'},
 {t:'How many wings does a butterfly have?',a:'4',w:['2','6','8'],c:'General Knowledge',d:'medium'},
 {t:'What is the national flower of India?',a:'Lotus',w:['Rose','Sunflower','Marigold'],c:'General Knowledge',d:'easy'},
 {t:'What is the currency of India?',a:'Rupee',w:['Taka','Riyal','Dinar'],c:'General Knowledge',d:'easy'},
 {t:'How many seconds are in one hour?',a:'3600',w:['600','360','36000'],c:'General Knowledge',d:'medium'},
 {t:'Which is the largest bird in the world?',a:'Ostrich',w:['Eagle','Emu','Albatross'],c:'General Knowledge',d:'medium'},
 {t:'How many colours are in the Indian national flag?',a:'4',w:['2','3','5'],c:'General Knowledge',d:'medium',e:'Saffron, white, green and the navy blue wheel.'},
 {t:'How many letters are in the English alphabet?',a:'26',w:['24','25','27'],c:'General Knowledge',d:'easy'},

 // ---- Movies ---------------------------------------------------------------
 {t:'Which film features the pirate Jack Sparrow?',a:'Pirates of the Caribbean',w:['Master and Commander','Treasure Island','The Goonies'],c:'Movies',d:'easy'},
 {t:'Who directed Jurassic Park?',a:'Steven Spielberg',w:['James Cameron','George Lucas','Ridley Scott'],c:'Movies',d:'medium'},
 {t:'In Toy Story, what type of toy is Woody?',a:'A cowboy',w:['An astronaut','A dinosaur','A soldier'],c:'Movies',d:'easy'},
 {t:'Which animated film features a lion cub named Simba?',a:'The Lion King',w:['Madagascar','Tarzan','Ice Age'],c:'Movies',d:'easy'},
 {t:'Who played Iron Man in the Marvel films?',a:'Robert Downey Jr.',w:['Chris Evans','Chris Hemsworth','Mark Ruffalo'],c:'Movies',d:'easy'},
 {t:'In Frozen, who is Elsa\u2019s sister?',a:'Anna',w:['Olaf','Kristoff','Ariel'],c:'Movies',d:'easy'},
 {t:'Which studio made Toy Story?',a:'Pixar',w:['DreamWorks','Disney Animation','Illumination'],c:'Movies',d:'medium'},
 {t:'What kind of creature is Pikachu?',a:'A mouse',w:['A rabbit','A cat','A bear'],c:'Movies',d:'medium',e:'Pikachu is the Electric Mouse Pokemon.'},
 {t:'Which film is about a ship that sinks after hitting an iceberg?',a:'Titanic',w:['The Poseidon Adventure','Pearl Harbor','Dunkirk'],c:'Movies',d:'easy'},
 {t:'Who is the wizard in The Lord of the Rings?',a:'Gandalf',w:['Dumbledore','Merlin','Saruman'],c:'Movies',d:'easy'},

 // ---- Music ----------------------------------------------------------------
 {t:'How many strings does a standard guitar have?',a:'6',w:['4','5','7'],c:'Music',d:'easy'},
 {t:'Who is known as the King of Pop?',a:'Michael Jackson',w:['Elvis Presley','Prince','Freddie Mercury'],c:'Music',d:'easy'},
 {t:'How many keys does a standard piano have?',a:'88',w:['76','61','100'],c:'Music',d:'medium'},
 {t:'The Beatles were formed in which city?',a:'Liverpool',w:['London','Manchester','Dublin'],c:'Music',d:'medium'},
 {t:'How many lines are in a musical staff?',a:'5',w:['4','6','7'],c:'Music',d:'medium'},
 {t:'Who sang the hit "Shape of You"?',a:'Ed Sheeran',w:['Bruno Mars','Justin Bieber','Shawn Mendes'],c:'Music',d:'medium'},
 {t:'The sitar is a traditional instrument of which country?',a:'India',w:['Egypt','China','Spain'],c:'Music',d:'medium'},
 {t:'Which band recorded "Bohemian Rhapsody"?',a:'Queen',w:['The Beatles','Led Zeppelin','Pink Floyd'],c:'Music',d:'medium'},
 {t:'What do you call a group of musicians playing together?',a:'A band',w:['A choir','A troupe','A cast'],c:'Music',d:'easy'},

 // ---- Food -----------------------------------------------------------------
 {t:'Which fruit is said to keep the doctor away?',a:'Apple',w:['Banana','Orange','Grape'],c:'Food',d:'easy'},
 {t:'What is the main ingredient in guacamole?',a:'Avocado',w:['Tomato','Cucumber','Pumpkin'],c:'Food',d:'easy'},
 {t:'Which spice is the most expensive by weight?',a:'Saffron',w:['Pepper','Cinnamon','Turmeric'],c:'Food',d:'hard'},
 {t:'What is tofu made from?',a:'Soybeans',w:['Rice','Corn','Wheat'],c:'Food',d:'medium'},
 {t:'Wine is made from which fruit?',a:'Grapes',w:['Apples','Berries','Plums'],c:'Food',d:'easy'},
 {t:'What is the main ingredient in bread?',a:'Flour',w:['Sugar','Butter','Rice'],c:'Food',d:'easy'},
 {t:'Marzipan is made mainly from which nut?',a:'Almond',w:['Walnut','Cashew','Peanut'],c:'Food',d:'medium'},
 {t:'Oranges are famous for which vitamin?',a:'Vitamin C',w:['Vitamin D','Vitamin A','Vitamin K'],c:'Food',d:'easy'},
 {t:'Coffee is made from what?',a:'Roasted beans',w:['Dried leaves','Pressed grapes','Ground nuts'],c:'Food',d:'easy'},

 // ---- Animals --------------------------------------------------------------
 {t:'Which animal is known as the ship of the desert?',a:'Camel',w:['Horse','Donkey','Llama'],c:'Animals',d:'easy'},
 {t:'How many hearts does an octopus have?',a:'3',w:['1','2','4'],c:'Animals',d:'hard'},
 {t:'What is a baby kangaroo called?',a:'Joey',w:['Cub','Kit','Pup'],c:'Animals',d:'medium'},
 {t:'Which bird is a symbol of peace?',a:'Dove',w:['Eagle','Swan','Owl'],c:'Animals',d:'easy'},
 {t:'What is a group of fish called?',a:'A school',w:['A herd','A flock','A swarm'],c:'Animals',d:'medium'},
 {t:'Which animal is known for its black and white stripes?',a:'Zebra',w:['Tiger','Skunk','Panda'],c:'Animals',d:'easy'},
 {t:'Which is the only mammal that can truly fly?',a:'Bat',w:['Flying squirrel','Sugar glider','Ostrich'],c:'Animals',d:'medium'},
 {t:'How many legs does a crab have?',a:'10',w:['6','8','12'],c:'Animals',d:'medium'},
 {t:'Which animal is the fastest on land?',a:'Cheetah',w:['Lion','Horse','Greyhound'],c:'Animals',d:'easy'},
 {t:'What is the largest species of big cat?',a:'Tiger',w:['Lion','Jaguar','Leopard'],c:'Animals',d:'medium'},
 {t:'What is a baby dog called?',a:'Puppy',w:['Kitten','Calf','Cub'],c:'Animals',d:'easy'},

 // ---- Mythology ------------------------------------------------------------
 {t:'In Greek mythology, who is the king of the gods?',a:'Zeus',w:['Poseidon','Hades','Apollo'],c:'Mythology',d:'easy'},
 {t:'In Hindu mythology, who is the god of destruction?',a:'Shiva',w:['Vishnu','Brahma','Indra'],c:'Mythology',d:'medium'},
 {t:'Thor is the Norse god of what?',a:'Thunder',w:['Fire','War','Love'],c:'Mythology',d:'easy'},
 {t:'Who is the Greek goddess of wisdom?',a:'Athena',w:['Hera','Aphrodite','Artemis'],c:'Mythology',d:'medium'},
 {t:'What is the name of Thor\u2019s hammer?',a:'Mjolnir',w:['Excalibur','Gungnir','Aegis'],c:'Mythology',d:'hard'},
 {t:'Which winged horse appears in Greek mythology?',a:'Pegasus',w:['Centaur','Phoenix','Griffin'],c:'Mythology',d:'medium'},
 {t:'In Hindu mythology, who is the god of creation?',a:'Brahma',w:['Shiva','Vishnu','Ganesha'],c:'Mythology',d:'medium'},
 {t:'In Egyptian mythology, who is the god of the underworld?',a:'Osiris',w:['Ra','Horus','Set'],c:'Mythology',d:'hard'},

 ...EXTRA_QUESTIONS,
];
