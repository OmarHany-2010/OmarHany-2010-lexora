# (word, sep, definition, arabic, [ex1, ex2], syn, ant, diff, family, refs, note)
E = []
def a(*t): E.append(t)

a("put off", True, "To delay something until a later time.", "يؤجّل / يرجئ",
  ["We had to put off the meeting until next Monday.", "She keeps putting off her dentist appointment."],
  ["postpone","delay","defer"], ["go ahead with"], "easy", "put", "Q1, Q97", "")
a("put away", True, "To store something in its proper place; or to save money for the future.", "يضع في مكانه / يدّخر",
  ["Please put away your toys before dinner.", "He puts away fifty dollars every month for emergencies."],
  ["store","save"], ["take out"], "easy", "put", "Q1, Q95, Q97", "Option in several questions; in Q95 it is one of two defensible answers for 'saving money'.")
a("put aside", True, "To save or keep something, especially money, for later use.", "يدّخر / يخصّص جانبًا",
  ["She puts aside a little money from every paycheck.", "I put aside some time each evening to study."],
  ["save","set aside","reserve"], ["spend"], "medium", "put", "Q93, Q95", "In Q93/Q95 'put aside' vs 'put away' are both defensible for 'saving money'.")
a("put in", True, "To place money in an account (deposit); or to add or install something.", "يودع (مبلغًا) / يُدخل أو يركّب",
  ["I put in two hundred dollars at the bank this morning.", "They put in a new kitchen last year."],
  ["deposit","install"], ["take out","withdraw"], "medium", "put", "Q94, Q96", "Q94 intended answer not clear from the PDF; sense 'deposit' used for Q96.")
a("put out", True, "To extinguish a fire or cigarette; to place something outside.", "يُطفئ (نارًا) / يُخرج",
  ["The firefighters put out the fire in twenty minutes.", "Please put out your cigarette before you come in."],
  ["extinguish","snuff out"], ["light"], "medium", "put", "Q94, Q96, Q97", "")
a("put on", True, "To dress yourself in clothing; to switch on or present something.", "يرتدي / يضع على",
  ["Put on a coat because it is freezing outside.", "She put on her glasses to read the menu."],
  ["wear","don"], ["take off"], "easy", "put", "Q3, Q22", "")
a("put up with", False, "To tolerate or endure something unpleasant without complaining.", "يتحمّل / يصبر على",
  ["I can't put up with this noise any longer.", "He puts up with a lot of stress at his job."],
  ["tolerate","endure","bear"], [], "medium", "put", "Q43", "")
a("show off", "depends", "To display your skills or possessions in order to impress others.", "يتباهى / يستعرض",
  ["He likes to show off his new car to everyone.", "Stop showing off in front of the guests!"],
  ["boast","flaunt","brag"], [], "easy", "show", "Q1", "")
a("bring back", True, "To return something; or to cause a memory to return.", "يُعيد (شيئًا) / يُذكّر بـ",
  ["Please bring back my book by Friday.", "That song brings back happy memories of my childhood."],
  ["return","recall"], [], "easy", "bring", "Q1, Q16, Q18", "")
a("bring up", True, "To mention a topic; or to raise a child.", "يُثير موضوعًا / يربّي طفلًا",
  ["Why did you bring up that subject at dinner?", "She brought up three children on her own."],
  ["raise","mention"], [], "medium", "bring", "Q8, Q20, Q66", "")
a("take after", False, "To resemble an older relative in appearance or character.", "يشبه (أحد أقاربه الأكبر)",
  ["Abdulla takes after his grandfather in many ways.", "My daughter takes after me; we both love painting."],
  ["resemble"], [], "medium", "take", "Q2", "")
a("talk back", False, "To answer rudely to a person in authority, such as a parent or teacher.", "يردّ بوقاحة / يتطاول بالكلام",
  ["Don't talk back to your teacher.", "The boy was punished because he talked back to his father."],
  ["answer back","sass"], [], "medium", "talk", "Q2, Q44", "")
a("stand by", "depends", "To support someone loyally; or to wait ready to act.", "يقف إلى جانب / يدعم",
  ["She stood by her friend during the difficult times.", "A good friend will always stand by you."],
  ["support","back","defend"], ["abandon","desert"], "medium", "stand", "Q2, Q42", "The sense 'wait ready' also exists.")
a("turn down", True, "To reject an offer or request; or to lower the volume or heat.", "يرفض / يخفض (الصوت)",
  ["The bank turned down his loan application.", "Please turn down the music; I'm trying to sleep."],
  ["reject","refuse","decline","lower"], ["accept","turn up"], "medium", "turn", "Q3, Q109, Q123", "")
a("take over", True, "To assume control or responsibility for something.", "يتولّى / يستلم السيطرة",
  ["She will take over the company when her father retires.", "A new manager took over the department in May."],
  ["assume control of","seize"], ["hand over"], "medium", "take", "Q3, Q8, Q100, Q102-105", "Appears mostly as a distractor option.")
a("hold on", False, "To wait for a short time; or to grip something tightly.", "ينتظر لحظة / يتمسّك",
  ["Hold on a minute, I'm almost ready.", "Hold on tight because the road is bumpy."],
  ["wait","hang on"], ["let go"], "easy", "hold", "Q4", "")
a("come over", False, "To visit someone at their home.", "يزور / يمرّ على",
  ["Come over to my house after dinner.", "My cousins came over last night."],
  ["visit","drop by"], [], "easy", "come", "Q4, Q33, Q61, Q82", "")
a("stand up", False, "To rise to your feet from a sitting position.", "يقف / ينهض واقفًا",
  ["Everyone stood up when the General entered.", "Stand up straight and listen!"],
  ["rise","get up"], ["sit down"], "easy", "stand", "Q4, Q5, Q25", "")
a("get up", False, "To rise from bed after sleeping; or to stand up.", "يستيقظ ويغادر السرير / ينهض",
  ["I get up at six every morning.", "What time did you get up today?"],
  ["rise","arise"], ["lie down","go to bed"], "easy", "get", "Q5", "")
a("go up", False, "To increase or rise in amount, price, or level.", "يرتفع / يزداد",
  ["Prices have gone up again this year.", "The temperature goes up in the afternoon."],
  ["increase","rise","climb"], ["go down","decrease"], "easy", "go", "Q5, Q13, Q14, Q25", "")
a("drop off", "depends", "To deliver or leave someone or something somewhere; to fall asleep; to decrease.", "يوصّل / ينام / يقلّ",
  ["I will drop off the papers at your office this afternoon.", "He dropped off in front of the TV."],
  ["deliver","doze off","decrease"], ["pick up"], "medium", "drop", "Q4, Q36, Q37, Q38, Q80", "Three senses appear in this quiz (deliver, fall asleep, decrease).")
a("call off", True, "To cancel something that was planned.", "يلغي",
  ["The match was called off because of heavy rain.", "They called off the trip at the last minute."],
  ["cancel","abandon"], ["go ahead with"], "medium", "call", "Q6", "")
a("turn off", True, "To stop a machine, light, or device from operating.", "يُطفئ / يوقف تشغيل",
  ["Turn off the lights when you leave the room.", "She turned off the TV and went to bed."],
  ["switch off","shut off"], ["turn on"], "easy", "turn", "Q6, Q111", "")
a("toss out", True, "To throw something away because it is no longer wanted.", "يرمي / يتخلص من",
  ["I'm going to toss out these old magazines.", "She tossed out the spoiled food."],
  ["discard","dump","throw away"], ["keep"], "easy", "toss", "Q7", "")
a("throw out", True, "To get rid of something unwanted; or to force someone to leave.", "يتخلّص من / يطرد",
  ["Don't throw out those books; they are still useful.", "The manager threw out the noisy customers."],
  ["discard","dispose of","expel"], ["keep"], "easy", "throw", "Q7", "Q7 lists 'throw up' (vomit), not 'throw out'; included as the equivalent of 'toss out'.")
a("throw away", True, "To put something in the trash because it is not needed.", "يرمي في القمامة",
  ["Don't throw away that old can; recycle it.", "He threw away the broken umbrella."],
  ["discard","dispose of","bin"], ["keep","save"], "easy", "throw", "Q106-110", "Appears as a distractor option in Q106-110.")
a("throw up", "depends", "To vomit.", "يتقيّأ",
  ["The child threw up after eating too much candy.", "I feel like I'm going to throw up."],
  ["vomit","be sick"], [], "medium", "throw", "Q7", "")
a("give in", False, "To stop resisting and agree to what someone wants; to surrender.", "يستسلم / يرضخ",
  ["The boy finally gave in and ate his vegetables.", "We will never give in to their demands."],
  ["yield","surrender","submit"], ["resist"], "medium", "give", "Q7, Q17", "")
a("give up", "depends", "To stop trying; to surrender; to quit a habit.", "يتخلّى / يستسلم / يقلع عن",
  ["Don't give up; you are almost there.", "The criminal gave up when the police surrounded the house."],
  ["quit","surrender","abandon"], ["persevere","continue"], "easy", "give", "Q15, Q34, Q35, Q88, Q89", "")
a("take off", True, "To remove clothing; or (of an aircraft) to leave the ground.", "يخلع / تقلع (الطائرة)",
  ["Please take off your shoes at the door.", "The plane took off at 10:23 PM."],
  ["remove","depart"], ["put on","land"], "easy", "take", "Q6, Q17, Q18, Q100, Q101", "")
a("go on", False, "To continue; or to happen.", "يستمر / يواصل",
  ["Please go on reading, Captain Rosato.", "The meeting went on for three hours."],
  ["continue","proceed"], ["stop"], "easy", "go", "Q9, Q29", "")
a("do over", True, "To repeat or redo something; also to redecorate.", "يعيد (عملًا) / يجدّد ديكور",
  ["My essay was full of errors, so I had to do it over.", "They did over the whole apartment in blue."],
  ["redo","repeat","redecorate"], [], "medium", "do", "Q9, Q24, Q78, Q79", "")
a("cut it out", False, "An informal command meaning to stop doing something annoying.", "كفّ عن هذا / توقّف",
  ["Cut it out! You're driving me crazy.", "I told the kids to cut it out."],
  ["stop","quit"], [], "easy", "cut", "Q9, Q10", "")
a("cut in", False, "To interrupt someone who is speaking; or to move in front of another vehicle.", "يقاطع / يتجاوز ويزاحم",
  ["It's rude to cut in while others are talking.", "A car cut in right in front of me."],
  ["interrupt","butt in"], [], "medium", "cut", "Q11", "")
a("cross off", True, "To draw a line through an item to remove it from a list.", "يشطب (بند من قائمة)",
  ["Cross off each item as you buy it.", "She crossed off the finished tasks."],
  ["strike out","delete","scratch out"], [], "medium", "cross", "Q10, Q71, Q77", "")
a("call down", True, "To scold or reprimand someone.", "يوبّخ",
  ["The teacher called us down for talking in class.", "The captain called down the soldier for being late."],
  ["reprimand","scold","rebuke"], ["praise"], "hard", "call", "Q12, Q66", "'Call down' in this sense is chiefly American informal usage.")
a("call up", True, "To telephone someone; or to summon someone for military service.", "يتصل هاتفيًا / يستدعي",
  ["I'll call up my brother tonight.", "The army called up thousands of reservists."],
  ["phone","ring","summon"], [], "medium", "call", "Q12, Q16, Q67, Q113", "")
a("call in", True, "To summon a person for help; or to telephone one's workplace (call in sick).", "يستدعي / يتصل بالعمل ليبلغ بمرضه",
  ["I called in sick because of a fever.", "The hospital called in a heart specialist."],
  ["summon","report"], [], "medium", "call", "Q12, Q26, Q64, Q65", "")
a("call on", "depends", "To ask someone to speak or answer; or to visit someone briefly.", "ينادي على (ليجيب) / يزور",
  ["The teacher called on me to answer the question.", "I will call on you tomorrow evening."],
  ["visit","ask"], [], "medium", "call", "Q23, Q24, Q64, Q65, Q66", "")
a("call back", True, "To return someone's phone call.", "يعاود الاتصال",
  ["I'm busy now; I'll call you back in an hour.", "Please call back after lunch."],
  ["return a call","ring back"], [], "easy", "call", "Q64, Q65, Q66", "")
a("call for", False, "To collect or pick up someone; or to require something.", "يمرّ لاصطحاب / يتطلب",
  ["I will call for you at eight o'clock.", "This situation calls for patience."],
  ["pick up","require","demand"], [], "medium", "call", "Q67, Q112, Q113", "")
a("check in", "depends", "To register on arrival at a hotel or airport; or to return a library book.", "يسجّل الدخول / يعيد كتابًا",
  ["You must check in at the hotel desk before getting a key.", "Please check in your books at the library desk."],
  ["register","sign in"], ["check out"], "easy", "check", "Q24, Q30, Q69, Q70", "In Q69 'check in' = return a library book.")
a("check out", "depends", "To leave a hotel after paying; to borrow a library book; to inspect or test.", "يغادر الفندق / يستعير كتابًا / يفحص",
  ["We must check out of the hotel by noon.", "You can check out three books at a time."],
  ["leave","borrow","inspect"], ["check in"], "medium", "check", "Q24, Q31, Q72, Q73, Q74, Q75", "Q75 could also be read as 'checked over'; 'checked out' is the best fit among the options.")
a("check off", True, "To mark an item on a list to show it is done.", "يضع علامة (✓) على بند",
  ["Check off each name on the list.", "He checked off the tasks he had finished."],
  ["tick off","mark"], [], "medium", "check", "Q71", "")
a("check over", True, "To examine something carefully to make sure it is correct or safe.", "يفحص بعناية",
  ["Check over your answers before you hand in the test.", "The mechanic checked over the engine."],
  ["inspect","examine","look over"], [], "medium", "check", "Q30, Q31, Q70, Q75", "")
a("check on", False, "To look at someone or something to see how it is doing.", "يطمئنّ على",
  ["I'll check on the baby in a few minutes.", "She checks on her grandmother every day."],
  ["monitor","look in on"], [], "medium", "check", "Q30, Q31", "")
a("carry out", True, "To complete or perform a task, plan, or order.", "ينفّذ / ينجز",
  ["The soldiers carried out the order immediately.", "We will carry out the experiment tomorrow."],
  ["perform","complete","execute"], ["abandon"], "medium", "carry", "Q68, Q72-75, Q98, Q99", "")
