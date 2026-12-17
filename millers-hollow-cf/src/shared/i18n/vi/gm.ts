/** Vietnamese phrases for the gm area, keyed by the exact English text. */
export const VI_GM: Record<string, string> = {
  // VoteCounter
  and: 'và',
  'Count the vote': 'Kiểm phiếu',
  Clear: 'Xóa',
  "Count every raised hand except {name}'s, then tap the crown on the Captain's choice: it counts twice.":
    'Đếm mọi cánh tay giơ lên trừ {name}, rồi chạm vào vương miện ở người Trưởng Làng chọn: phiếu đó tính gấp đôi.',
  'Ask who votes for whom and count the raised hands.': 'Hỏi xem ai bỏ phiếu cho ai rồi đếm số tay giơ lên.',
  '{captain} votes for {name}': '{captain} bỏ phiếu cho {name}',
  'One vote fewer for {name}': 'Giảm một phiếu của {name}',
  '{name}: {count} vote': '{name}: {count} phiếu',
  '{name}: {count} votes': '{name}: {count} phiếu',
  'One vote more for {name}': 'Tăng một phiếu cho {name}',
  '{counted} of {available} hands counted': 'Đã đếm {counted}/{available} tay',
  'Captain voted': 'Trưởng Làng đã bỏ phiếu',
  'Captain not yet': 'Trưởng Làng chưa bỏ phiếu',
  '{name} has the most votes: Lynch': '{name} nhiều phiếu nhất: Treo cổ',
  'Tie between {names}. {scapegoat} is the Scapegoat and takes the blame.':
    'Hòa phiếu giữa {names}. {scapegoat} là Vật Tế Thần và chịu tội thay.',
  'Tie between {names}. By the base rules nobody is out. If your table lets the Captain break ties, lynch their choice.':
    'Hòa phiếu giữa {names}. Theo luật gốc không ai bị treo cổ. Nếu bàn chơi cho Trưởng Làng quyết định khi hòa, hãy treo cổ người họ chọn.',
  'Eliminate the Scapegoat': 'Loại Vật Tế Thần',
  'Nobody is out': 'Không ai bị loại',
  'Lynch {name}': 'Treo cổ {name}',

  // GmConsole: night steps & narration
  Werewolves: 'Ma Sói',
  Sisters: 'Hai Chị Em',
  Brothers: 'Ba Anh Em',
  'The Lovers': 'Cặp Đôi',
  'I will touch the two Lovers on the shoulder. Lovers, open your eyes and look at each other. If one of you dies, the other dies of grief.':
    'Quản Trò sẽ chạm vai hai người thuộc Cặp Đôi. Cặp Đôi, hãy mở mắt và nhìn nhau. Nếu một người chết, người kia cũng chết vì đau buồn.',
  'Lovers, close your eyes.': 'Cặp Đôi, nhắm mắt.',
  'The Charmed': 'Người Bị Mê Hoặc',
  'I will touch the players the Piper charmed tonight. Everyone who is charmed, open your eyes and recognise one another.':
    'Quản Trò sẽ chạm vai những người bị Người Thổi Sáo mê hoặc đêm nay. Tất cả những người bị mê hoặc, hãy mở mắt và nhận ra nhau.',
  'Charmed ones, close your eyes.': 'Những người bị mê hoặc, nhắm mắt.',
  'Both potions are used: pause as if she were choosing.':
    'Đã dùng cả hai bình: hãy dừng một chút như thể Phù Thủy đang chọn.',
  'Only the poison is left.': 'Chỉ còn Bình Độc.',
  'Only the heal is left.': 'Chỉ còn Bình Cứu.',
  'The Werewolves': 'Ma Sói',
  'The Sisters': 'Hai Chị Em',
  'The Brothers': 'Ba Anh Em',
  '{name}, close your eyes.': '{name}, nhắm mắt.',
  '{head} and {last}': '{head} và {last}',
  '{names} are the {role}.': '{names} là {role}.',
  '{name} is {role}.': '{name} là {role}.',
  '{name} is the {role}.': '{name} là {role}.',
  "Night falls on Miller's Hollow. Everyone, close your eyes.": "Đêm xuống trên Miller's Hollow. Cả làng nhắm mắt.",
  "The sun rises over Miller's Hollow. Everyone, open your eyes.": "Mặt trời mọc trên Miller's Hollow. Cả làng mở mắt.",
  'Narration is on.': 'Đã bật đọc lời dẫn.',
  "This device has no Vietnamese voice. Add one in your phone or computer's speech settings (Text-to-speech), then reload.":
    'Thiết bị này chưa có giọng đọc tiếng Việt. Hãy thêm trong cài đặt giọng nói (Chuyển văn bản thành giọng nói) của điện thoại hoặc máy tính, rồi tải lại trang.',

  // GmConsole: dawn preview
  '{name} ({role}) dies: {cause}.': '{name} ({role}) chết: {cause}.',
  'heartbreak over {name}': 'đau buồn vì {name}',
  '{name} then takes a final shot.': '{name} bắn phát súng cuối cùng.',
  '{name} names a new Captain.': '{name} chọn Trưởng Làng mới.',
  '{name} is protected by the Defender.': '{name} được Bảo Vệ che chở.',
  'The victim': 'Nạn nhân',
  '{name} is infected and secretly joins the pack.': '{name} bị nguyền và bí mật gia nhập bầy sói.',
  '{name} is saved by the Witch.': '{name} được Phù Thủy cứu.',
  '{name} ({role}) survives the attack: the first wound is not fatal.':
    '{name} ({role}) sống sót sau đòn tấn công: vết thương đầu tiên không chí mạng.',
  'caught peeking at the Werewolves': 'bị Ma Sói bắt gặp khi nhìn lén',
  'devoured by the Werewolves': 'bị Ma Sói cắn',
  'devoured by the Big Bad Wolf': 'bị Sói Trùm cắn',
  'torn apart by the White Werewolf': 'bị Sói Trắng xé xác',
  'A victim': 'Một nạn nhân',
  'poisoned by the Witch': 'bị Phù Thủy đầu độc',
  'Nobody dies tonight.': 'Đêm nay không ai chết.',
  'Cupid has not linked two Lovers.': 'Thần Tình Yêu chưa ghép đôi cho hai người.',
  'The Seer has not inspected anyone.': 'Tiên Tri chưa soi ai.',
  'The Defender has not protected anyone.': 'Bảo Vệ chưa bảo vệ ai.',
  'The Werewolves have not chosen a victim.': 'Ma Sói chưa chọn nạn nhân.',

  // GmConsole: confirmations & phase badges
  'Lynch {name}?': 'Treo cổ {name}?',
  '{name} is the Village Idiot: the card is revealed, but {name} is spared and loses their vote. Night falls.':
    '{name} là Thằng Ngốc: lá bài được lật lên, nhưng {name} được tha và mất quyền bỏ phiếu. Đêm xuống.',
  '{name} is the Elder: killing them strips every villager of their powers. The card is revealed to everyone.':
    '{name} là Già Làng: giết người này sẽ làm toàn bộ dân làng mất năng lực. Lá bài được lật cho mọi người thấy.',
  "{name}'s card is revealed to everyone. Undo rewinds the game, not what people saw.":
    'Lá bài của {name} sẽ lộ cho mọi người. Hoàn tác chỉ quay lại ván đấu, không xóa được điều mọi người đã thấy.',
  'End the day with nobody out?': 'Kết thúc ngày mà không loại ai?',
  'The vote is a tie. Night {round} begins.': 'Phiếu bầu hòa. Đêm {round} bắt đầu.',
  'Go to Night {round}': 'Sang Đêm {round}',
  'Reveal dawn to everyone?': 'Công bố bình minh cho mọi người?',
  'Reveal dawn': 'Mở bình minh',
  'Start the night without everyone?': 'Bắt đầu đêm khi chưa đủ người?',
  '{names} has not looked at their card yet.': '{names} chưa xem bài.',
  '{names} have not looked at their card yet.': '{names} chưa xem bài.',
  'Start Night 1': 'Bắt đầu Đêm 1',
  Deal: 'Chia bài',
  'Night {round}': 'Đêm {round}',
  'Day {round}': 'Ngày {round}',
  'Dawn {round}': 'Bình minh {round}',

  // GmConsole: status strip & banners
  alive: 'còn sống',
  wolf: 'sói',
  wolves: 'sói',
  offline: 'ngoại tuyến',
  'Debate timer': 'Đồng hồ thảo luận',
  Pause: 'Tạm dừng',
  Start: 'Bắt đầu',
  'Restart the timer at {time}': 'Đặt lại đồng hồ {time}',
  'Hold every night step for at least 8 seconds': 'Giữ mỗi bước ban đêm ít nhất 8 giây',
  'Even pacing': '8 giây mỗi bước',
  '{time} defense': 'Biện hộ {time}',
  'Overtime': 'Quá giờ',
  'Timer settings': 'Cài đặt đồng hồ',
  'Debate': 'Thảo luận',
  'Defense': 'Biện hộ',
  'Decrease debate time': 'Giảm thời gian thảo luận',
  'Increase debate time': 'Tăng thời gian thảo luận',
  'Decrease defense time': 'Giảm thời gian biện hộ',
  'Increase defense time': 'Tăng thời gian biện hộ',
  Narrate: 'Đọc lời dẫn',
  'Undo last action ({count} available)': 'Hoàn tác bước trước (còn {count} lượt)',
  'Nothing to undo': 'Không có gì để hoàn tác',
  Undo: 'Hoàn tác',
  'Back to the lobby?': 'Về phòng chờ?',
  'This game ends for everyone. You return to the lobby with the same players, roles and table rules, so people can join or leave before you deal again.':
    'Ván này sẽ kết thúc với mọi người. Bạn quay lại phòng chờ với cùng người chơi, vai trò và luật bàn, để mọi người có thể vào hoặc rời đi trước khi chia bài lại.',
  'Back to lobby': 'Về phòng chờ',
  Restart: 'Chơi lại',
  Recovery: 'Khôi phục',
  'Hide recovery code': 'Ẩn mã khôi phục',
  More: 'Thêm',
  'The village killed its Elder.': 'Dân làng đã giết Già Làng.',
  'Every villager has lost their powers: their roles are no longer called at night and the Hunter no longer shoots.':
    'Tất cả dân làng đã mất năng lực: vai của họ không còn được gọi vào ban đêm và Thợ Săn không còn bắn.',
  '{wolves} against {villagers}': '{wolves} đấu với {villagers}',
  '{count} Werewolf': '{count} Ma Sói',
  '{count} Werewolves': '{count} Ma Sói',
  '{count} villager': '{count} dân làng',
  '{count} villagers': '{count} dân làng',
  "House rule: the village can no longer outvote the pack, so many tables end here. The official rules play on until the last villager falls. End now unless a potion, a Hunter's shot or a Captain's double vote can still turn it.":
    'Luật bàn: dân làng không thể bỏ phiếu thắng bầy sói nữa nên nhiều bàn kết thúc tại đây. Luật chính thức chơi đến khi dân làng cuối cùng ngã xuống. Hãy kết thúc ngay trừ khi còn bình thuốc, phát súng Thợ Săn hoặc phiếu đôi của Trưởng Làng xoay chuyển được.',
  'A Werewolf and a villager are Lovers and both alive: they win together if they are the last two. Ending now takes that from them.':
    'Một Ma Sói và một dân làng là Cặp Đôi và đều còn sống: họ thắng cùng nhau nếu là hai người cuối cùng. Kết thúc ngay sẽ tước cơ hội đó của họ.',
  'End the game: Werewolves win?': 'Kết thúc ván: Ma Sói thắng?',
  'Every card is revealed and the final story is shown to everyone.':
    'Mọi lá bài sẽ được lật và biên niên cuối ván hiện cho tất cả mọi người.',
  'Werewolves win': 'Ma Sói thắng',
  'End game: Werewolves win': 'Kết thúc: Ma Sói thắng',

  // GmConsole: deal & active night script
  'Everyone looks at their card': 'Mọi người xem bài của mình',
  '“Look at your card in secret. Then put your phone face down and close your eyes.”':
    '“Hãy xem bí mật lá bài của bạn. Sau đó úp điện thoại xuống và nhắm mắt lại.”',
  'of {total} have looked': 'trong {total} người đã xem',
  'Start without waiting': 'Bắt đầu không cần chờ',
  '{a} and {b} are the Lovers.': '{a} và {b} là Cặp Đôi.',
  'Charmed: {names}.': 'Bị mê hoặc: {names}.',
  'Step {current}/{total}': 'Bước {current}/{total}',
  'Dead · Bluff call': 'Đã chết · Gọi giả',
  'Hold {seconds}s': 'Chờ {seconds}s',
  'Reveal Dawn': 'Mở Bình Minh',
  'Next Role': 'Vai Tiếp Theo',
  'Then: “{closer}”': 'Sau đó: “{closer}”',
  'Read again': 'Đọc lại',
  'Cupid did not link two Lovers. Go back with Undo, or read the call and move on.':
    'Thần Tình Yêu chưa ghép đôi hai người. Quay lại bằng Hoàn tác, hoặc đọc lời gọi rồi đi tiếp.',
  'Read the call aloud anyway and pause, so nobody learns this role is gone.':
    'Vẫn đọc to lời gọi và dừng một nhịp để không ai biết vai này đã chết.',
  'The spare cards': 'Hai lá bài dư',
  'Show the Thief': 'Cho Kẻ Trộm xem',
  'Take {role}': 'Lấy {role}',
  'Keep the Thief card': 'Giữ lá Kẻ Trộm',
  'No Werewolf was dealt, so the Thief must take the Werewolf card.':
    'Không có Ma Sói nào được chia, nên Kẻ Trộm bắt buộc phải lấy lá Ma Sói.',
  'Show the Seer:': 'Cho Tiên Tri xem:',
  is: 'là',
  'a Werewolf': 'Ma Sói',
  'the {role} (Village)': '{role} (Dân làng)',
  'Now hunts with the pack. The Seer only sees the card.': 'Hiện đi săn cùng bầy sói. Tiên Tri chỉ thấy lá bài.',
  'Show the Seer': 'Cho Tiên Tri xem',
  'Stays with the village': 'Ở lại phe dân làng',
  'Joins the Werewolves': 'Theo phe Ma Sói',
  'Second victim:': 'Nạn nhân thứ hai:',
  'Turns on:': 'Phản bội:',
  'tap Devour on a player below': 'chạm Cắn ở người chơi bên dưới',
  'nobody yet': 'chưa chọn ai',
  'Nobody tonight': 'Đêm nay không chọn',
  'Marked:': 'Bị đánh dấu:',
  'Charmed tonight:': 'Bị mê hoặc đêm nay:',
  'tap Mark on a player below, or nobody': 'chạm Đánh dấu bên dưới, hoặc bỏ qua',
  'tap Charm on two players below': 'chạm Mê hoặc hai người bên dưới',
  'Role model:': 'Thần tượng:',
  'tap Role model on a player below': 'chạm Thần tượng ở người chơi bên dưới',
  'Protected:': 'Được bảo vệ:',
  'tap Protect on a player below': 'chạm Bảo vệ ở người chơi bên dưới',
  "{name} was protected last night and can't be chosen again.": '{name} đã được bảo vệ đêm qua và không thể chọn lại.',
  'Victim:': 'Nạn nhân:',
  'tap Target on a player below': 'chạm Chọn ở người chơi bên dưới',
  'Little Girl ({name}) caught': 'Cô Bé ({name}) bị bắt',
  'Catch Little Girl ({name})': 'Bắt Cô Bé ({name})',
  '{father} infects {victim}': '{father} nguyền {victim}',
  'the victim': 'nạn nhân',
  'Infect instead ({name}, once)': 'Nguyền thay vì giết ({name}, 1 lần)',
  'Werewolf victim:': 'Nạn nhân của Ma Sói:',
  none: 'không có',
  'none (the Defender saved {name})': 'không có (Bảo Vệ đã cứu {name})',
  'none ({name} is infected, not killed)': 'không có ({name} bị nguyền, không chết)',
  'Heal potion used': 'Đã dùng Bình Cứu',
  Healing: 'Đang cứu',
  'Use heal potion': 'Dùng Bình Cứu',
  'Poison:': 'Bình Độc:',
  'already used': 'đã dùng',
  'on {name}': 'lên {name}',
  'tap Poison on a player below': 'chạm Đầu độc ở người chơi bên dưới',
  'Clear poison': 'Bỏ đầu độc',

  // GmConsole: dawn resolve & day debate
  '{name} takes a final shot': '{name} bắn phát súng cuối',
  'The Hunter': 'Thợ Săn',
  '{name} names a successor': '{name} chọn người kế nhiệm',
  'The Captain': 'Trưởng Làng',
  'Hold fire': 'Không bắn',
  'Ask the Hunter who they shoot, then tap Shoot on that player, or tap Hold fire if they choose not to shoot.':
    'Hỏi Thợ Săn bắn ai rồi chạm Bắn ở người chơi đó, hoặc chạm Không bắn nếu họ chọn giữ lại phát súng.',
  'Ask the Hunter who they shoot, then tap Shoot on that player. This must happen before play continues.':
    'Hỏi Thợ Săn bắn ai, rồi chạm Bắn ở người chơi đó. Phải xong bước này mới tiếp tục ván.',
  'Ask the dying Captain who inherits the badge, then tap Make Captain on that player.':
    'Hỏi Trưởng Làng sắp chết trao huy hiệu cho ai, rồi chạm Chọn Trưởng Làng ở người đó.',
  'Unless that ends the game, night falls right after.': 'Trừ khi việc đó kết thúc ván, đêm sẽ xuống ngay sau đó.',
  '“The sun rises. Everyone, open your eyes.” Name the dead, but keep their cards face down and how they died to yourself.':
    '“Mặt trời mọc. Cả làng mở mắt.” Đọc tên người chết, nhưng giữ úp lá bài và giữ kín nguyên nhân cái chết.',
  'Day {round}: elect a Captain': 'Ngày {round}: bầu Trưởng Làng',
  'Day {round}: debate and vote': 'Ngày {round}: thảo luận và bỏ phiếu',
  'Last night': 'Đêm qua',
  'Read only the names. Their cards and the causes are for you: players see just who died.':
    'Chỉ đọc tên. Lá bài và nguyên nhân chỉ dành cho Quản Trò: người chơi chỉ thấy ai chết.',
  'A peaceful night. Nobody died.': 'Một đêm bình yên. Không ai chết.',
  'The village elects a Captain, whose vote counts double. Tap Make Captain on the winner.':
    'Dân làng bầu một Trưởng Làng, người có phiếu bầu tính gấp đôi. Chạm Chọn Trưởng Làng ở người thắng.',
  'Play without a Captain': 'Chơi không có Trưởng Làng',
  'Let the village debate, then count the vote below or tap Lynch on the player voted out.':
    'Để dân làng thảo luận, rồi kiểm phiếu bên dưới hoặc chạm Treo cổ ở người bị loại.',
  '“The Raven has marked {name}: two votes against them today.”':
    '“Con Quạ đã đánh dấu {name}: người này chịu sẵn hai phiếu hôm nay.”',
  'Judge signalled: a second vote follows': 'Thẩm Phán đã ra hiệu: sẽ bỏ phiếu lần hai',
  'The Judge gave their sign': 'Thẩm Phán đã ra hiệu',
  'The Scapegoat takes the blame?': 'Vật Tế Thần chịu tội thay?',
  'The vote is tied, so the Scapegoat is eliminated instead. The card is revealed to everyone.':
    'Phiếu bầu hòa, nên Vật Tế Thần bị loại thay. Lá bài được lật cho mọi người thấy.',

  // GmConsole: player grid, full-screen card & bottom bar
  Players: 'Người chơi',
  Captain: 'Trưởng Làng',
  Lover: 'Cặp Đôi',
  Charmed: 'Bị mê hoặc',
  'Spared · no vote': 'Được tha · mất phiếu',
  'Protected tonight': 'Được bảo vệ đêm nay',
  'Wakes now': 'Đang thức',
  'with the pack': 'theo bầy sói',
  'role model': 'thần tượng',
  dead: 'đã chết',
  Looked: 'Đã xem',
  'Not yet': 'Chưa xem',
  Linked: 'Đã ghép',
  Link: 'Ghép đôi',
  Inspected: 'Đã soi',
  Inspect: 'Soi',
  Protected: 'Đã bảo vệ',
  Protect: 'Bảo vệ',
  'Role model': 'Thần tượng',
  Devour: 'Cắn',
  Kill: 'Giết',
  Mark: 'Đánh dấu',
  Charm: 'Mê hoặc',
  Target: 'Chọn',
  Poison: 'Đầu độc',
  'Shoot {name}?': 'Bắn {name}?',
  '{name} is the Elder: killing them strips every villager of their powers. Their card stays face down until the game ends.':
    '{name} là Già Làng: giết người này sẽ làm toàn bộ dân làng mất năng lực. Lá bài của họ vẫn úp cho đến khi hết ván.',
  '{name} is eliminated. Their card stays face down until the game ends.':
    '{name} bị loại. Lá bài của họ vẫn úp cho đến khi hết ván.',
  'Shoot {name}': 'Bắn {name}',
  'Make {name} Captain?': 'Chọn {name} làm Trưởng Làng?',
  'Make {name} Captain': 'Chọn {name} làm Trưởng Làng',
  Shoot: 'Bắn',
  'Make Captain': 'Chọn Trưởng Làng',
  Lynch: 'Treo cổ',
  'Tie vote: nobody is out': 'Hòa phiếu: không ai bị loại',
  'Showing {heading}': 'Đang hiện {heading}',
  Done: 'Xong',
  Cancel: 'Hủy',
  '{count} waiting': '{count} đang chờ',

  // Table rules: Witch, Seer, saves
  Werewolf: 'Ma Sói',
  'Not a werewolf': 'Không phải Ma Sói',
  'Cannot self-heal after Night 1.': 'Không thể tự cứu sau Đêm 1.',
  'Cannot self-heal.': 'Không thể tự cứu.',
  'Cannot save a caught Little Girl.': 'Không thể cứu Cô Bé bị bắt.',
  'One potion per night: clear poison to heal.': 'Mỗi đêm một bình: bỏ Bình Độc để cứu.',
  'One potion per night: undo heal to poison.': 'Mỗi đêm một bình: bỏ Bình Cứu để đầu độc.',
  'unavailable tonight (one potion per night)': 'không dùng được đêm nay (mỗi đêm một bình)',
  'Do not show the victim.': 'Không cho Phù Thủy thấy nạn nhân.',
  'Do not show the victim: ask if she wants to heal whoever the wolves attacked.':
    'Không cho Phù Thủy thấy nạn nhân: hỏi cô ấy có muốn cứu người bị Ma Sói cắn không.',
  'Do not show the victim: her heal potion is already used.':
    'Không cho Phù Thủy thấy nạn nhân: Bình Cứu đã được dùng rồi.',
  'Point to {name} to show the Witch (she still has her heal potion).':
    'Chỉ vào {name} cho Phù Thủy thấy (cô ấy vẫn còn Bình Cứu).',
  'Point to {name} to show the Witch.': 'Chỉ vào {name} cho Phù Thủy thấy.',
  '{name} (shielded by Defender — healing kills them)': '{name} (được Bảo Vệ che chở — cứu thêm sẽ chết)',

  // Table rules: Werewolves, Thief
  'Werewolves, open your eyes and recognise one another. Nobody dies tonight.':
    'Ma Sói, hãy mở mắt và nhận mặt nhau. Đêm nay không ai chết.',
  'First night: the pack only opens its eyes to recognise one another. No victim tonight.':
    'Đêm đầu tiên: bầy sói chỉ mở mắt nhận mặt nhau. Đêm nay không có nạn nhân.',
  'A spare card is a Werewolf, so the Thief must take a Werewolf card.':
    'Có lá bài dư là Ma Sói, nên Kẻ Trộm bắt buộc phải lấy lá Ma Sói.',
  'Self-destruct': 'Tự nổ',
  'Self-destruct {name}?': '{name} tự nổ?',
  '{name} reveals as a Werewolf, dies, and night falls with no vote.':
    '{name} lộ thân phận Ma Sói, chết ngay và đêm xuống mà không bỏ phiếu.',
  'Self-destruct {name}': '{name} tự nổ',
  'pack (no power)': 'bầy sói (mất năng lực)',

  // Table rules: Cupid, Lovers, Defender, Little Girl
  'A Werewolf and a villager are Lovers and both alive: they win with Cupid if only those three (or the two Lovers) remain. Ending now takes that from them.':
    'Một Ma Sói và một dân làng là Cặp Đôi và đều còn sống: họ thắng cùng Thần Tình Yêu nếu chỉ còn lại ba người đó (hoặc hai người trong Cặp Đôi). Kết thúc ngay sẽ tước cơ hội đó của họ.',
  "Lovers also see each other's card on their phones.": 'Cặp Đôi cũng thấy lá bài của nhau trên điện thoại.',
  'Little Girl ({name}) may not peek tonight.': 'Cô Bé ({name}) không được nhìn lén đêm nay.',

  // Table rules: Votes, Captain, Scapegoat, Village Idiot
  'Revote between {names}. A second tie means nobody is out.':
    'Bầu lại giữa {names}. Nếu hòa lần nữa thì không ai bị treo cổ.',
  'Nobody left may vote today (chosen by the Scapegoat).':
    'Không còn ai được bỏ phiếu hôm nay (theo lựa chọn của Vật Tế Thần).',
  'Only {names} may vote today.': 'Chỉ {names} được bỏ phiếu hôm nay.',
  "Count every raised hand except {name}'s, then tap the crown on the Captain's choice: it counts 1.5 votes.":
    'Đếm mọi cánh tay giơ lên trừ {name}, rồi chạm vào vương miện ở người Trưởng Làng chọn: phiếu đó tính 1,5 phiếu.',
  "Count every raised hand except {name}'s, then tap the crown on the Captain's choice: it counts 1 vote and breaks ties.":
    'Đếm mọi cánh tay giơ lên trừ {name}, rồi chạm vào vương miện ở người Trưởng Làng chọn: phiếu đó tính 1 phiếu và phá hòa.',
  'The village spares everyone': 'Dân làng tha cho tất cả',
  "Tied at {count}; {captain}'s vote breaks the tie.": 'Hòa {count} phiếu; phiếu của Trưởng Làng {captain} phá hòa.',
  'Tie between {names}. Hold one revote between the tied players.':
    'Hòa phiếu giữa {names}. Hãy bỏ phiếu lại một lần giữa nhóm hòa.',
  'Revote between the tied': 'Bầu lại nhóm hòa',
  'Tie between {names}. Ask {captain} (the Captain) to choose who is eliminated.':
    'Hòa phiếu giữa {names}. Hỏi Trưởng Làng {captain} chọn người bị treo cổ.',
  'Second tie between {names}. Nobody is out.': 'Lại hòa phiếu giữa {names}. Không ai bị treo cổ.',
  'Tie between {names}. There is no Captain to break the tie, so nobody is out.':
    'Hòa phiếu giữa {names}. Không có Trưởng Làng để phá hòa, nên không ai bị treo cổ.',
  'Tie between {names}. {captain} (the Captain) breaks ties — lynch their choice, or nobody is out.':
    'Hòa phiếu giữa {names}. Trưởng Làng {captain} có quyền phá hòa — treo cổ người họ chọn, hoặc không ai bị loại.',
  '{name} is the Village Idiot: the card is revealed, {name} is spared and loses their vote, and the village votes again today.':
    '{name} là Thằng Ngốc: lá bài được lật lên, {name} được tha, mất quyền bỏ phiếu, và dân làng bỏ phiếu lại ngay hôm nay.',
  'The village spares everyone. Night {round} begins.': 'Dân làng tha cho tất cả. Đêm {round} bắt đầu.',
  "{name} chooses tomorrow's voters": '{name} chọn người bỏ phiếu ngày mai',
  'The Scapegoat': 'Vật Tế Thần',
  'Tear up the badge': 'Xé huy hiệu',
  'Save voters': 'Lưu danh sách',
  'Ask the Scapegoat who may vote tomorrow, toggle those players below, then tap Save voters ({count} allowed).':
    'Hỏi Vật Tế Thần ai được bỏ phiếu ngày mai, bật chọn những người đó bên dưới rồi chạm Lưu danh sách ({count} người).',
  'Ask the dying Captain who inherits the badge, then tap Make Captain on that player, or tap Tear up the badge if they destroy it.':
    'Hỏi Trưởng Làng sắp chết trao huy hiệu cho ai rồi chạm Chọn Trưởng Làng ở người đó, hoặc chạm Xé huy hiệu nếu họ hủy bỏ.',
  'The village elects a Captain, whose vote counts 1.5x. Tap Make Captain on the winner.':
    'Dân làng bầu một Trưởng Làng có phiếu tính 1,5. Chạm Chọn Trưởng Làng ở người thắng.',
  'The village elects a Captain, who breaks tied votes. Tap Make Captain on the winner.':
    'Dân làng bầu một Trưởng Làng có quyền phá hòa phiếu. Chạm Chọn Trưởng Làng ở người thắng.',
  '“Only {names} may vote today (chosen by the Scapegoat).”':
    '“Chỉ {names} được bỏ phiếu hôm nay (Vật Tế Thần chỉ định).”',
  '“Nobody may vote today (barred by the Scapegoat).”': '“Hôm nay không ai được bỏ phiếu (Vật Tế Thần cấm).”',
  'Barred · no vote': 'Bị cấm · mất phiếu',
  'May vote': 'Được bầu',
  'No vote': 'Không bầu',

  // Table rules: Deaths, Hunter, Elder
  'Hunter, open your eyes and point to the player you will shoot if you die.':
    'Thợ Săn, hãy mở mắt và chỉ vào người bạn sẽ bắn nếu bạn chết.',
  'The Hunter has not pinned a target.': 'Thợ Săn chưa ghim mục tiêu.',
  'The Elder has died.': 'Già Làng đã chết.',
  'Every villager has lost their powers: their roles are no longer called at night, except the Hunter keeps their shot.':
    'Tất cả dân làng đã mất năng lực: vai của họ không còn được gọi vào ban đêm, chỉ Thợ Săn vẫn giữ phát súng.',
  'Let {name} say their last words': 'Cho {name} nói lời trăn trối',
  'Pinned target:': 'Mục tiêu đã ghim:',
  'tap Aim on a player below': 'chạm Ghim ở người chơi bên dưới',
  'Hunter target': 'mục tiêu Thợ Săn',
  Aimed: 'Đã ghim',
  Aim: 'Ghim',
  '“The sun rises. Everyone, open your eyes.” Name the dead and turn their cards face up, but keep how they died to yourself.':
    '“Mặt trời mọc. Cả làng mở mắt.” Đọc tên người chết và lật ngửa lá bài của họ, nhưng giữ kín nguyên nhân cái chết.',
  'Name the dead and turn their cards face up. Keep how they died to yourself.':
    'Đọc tên người chết và lật ngửa lá bài của họ. Giữ kín nguyên nhân cái chết.',
  'The vote is tied, so the Scapegoat is eliminated instead. Their card stays face down until the game ends.':
    'Phiếu bầu hòa, nên Vật Tế Thần bị loại thay. Lá bài của họ vẫn úp cho đến khi hết ván.',
};
