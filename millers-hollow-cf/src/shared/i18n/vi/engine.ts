/** Vietnamese phrases for the engine area, keyed by the exact English text. */
export const VI_ENGINE: Record<string, string> = {
  '{name}': '{name}',
  // Dawn summary format
  '{name} ({role}) — {cause}': '{name} ({role}) — {cause}',

  // Death causes
  'heartbreak over {name}': 'đau lòng vì {name}',
  'caught peeking at the Werewolves': 'bị bắt gặp nhìn trộm Ma Sói',
  'devoured by Werewolves': 'bị Ma Sói ăn thịt',
  'devoured by the Big Bad Wolf': 'bị Sói Trùm ăn thịt',
  'torn apart by the White Werewolf': 'bị Sói Trắng xé xác',
  'poisoned by the Witch': 'bị Phù Thủy đầu độc',
  'shot by the Hunter': 'bị Thợ Săn bắn',
  'eliminated by Village Vote': 'bị dân làng treo cổ',
  'blamed for the tied vote': 'chịu tội thay khi phiếu hòa',

  // Chronicle entries
  '{name} ({role}) died — {cause}.': '{name} ({role}) đã chết — {cause}.',
  "{name}'s role model was gone: the Wild Child joined the Werewolves.":
    'Hình mẫu của {name} đã chết: Đứa Trẻ Hoang gia nhập bầy Ma Sói.',
  'The village killed its own Elder. Every villager lost their special powers.':
    'Dân làng đã giết Già Làng. Mọi dân làng đều mất năng lực đặc biệt.',
  'The Stuttering Judge called for a second vote.': 'Thẩm Phán Nói Lắp đã yêu cầu bỏ phiếu lần thứ hai.',
  'Roles dealt to {count} players.': 'Đã chia vai cho {count} người chơi.',
  'The village chose not to elect a Captain.': 'Dân làng quyết định không bầu Trưởng Làng.',
  'Thief ({name}) swapped into {role}.': 'Kẻ Trộm ({name}) đã đổi sang vai {role}.',
  'The Big Bad Wolf chose {name} as a second victim.': 'Sói Trùm đã chọn {name} làm nạn nhân thứ hai.',
  'The White Werewolf turned on {name}.': 'Sói Trắng đã quay sang tấn công {name}.',
  'The Piper charmed {a}.': 'Người Thổi Sáo đã mê hoặc {a}.',
  'The Piper charmed {a} and {b}.': 'Người Thổi Sáo đã mê hoặc {a} và {b}.',
  'The Raven marked {name}.': 'Con Quạ đã đánh dấu {name}.',
  'The Wolf-Hound ({name}) chose to run with the Werewolves.': 'Chó Sói ({name}) chọn theo phe Ma Sói.',
  'The Wolf-Hound ({name}) chose to stay with the village.': 'Chó Sói ({name}) chọn ở lại phe dân làng.',
  'The Wild Child ({child}) chose {model} as a role model.': 'Đứa Trẻ Hoang ({child}) đã chọn {model} làm hình mẫu.',
  'Cupid bound {a} and {b} as Lovers.': 'Thần Tình Yêu đã ghép đôi {a} và {b}.',
  'Seer inspected {name} ({role}).': 'Tiên Tri đã soi {name} ({role}).',
  'Werewolves targeted {name} (caught Little Girl peeking).': 'Ma Sói nhắm vào {name} (bắt gặp Cô Bé nhìn trộm).',
  'Werewolves targeted {name}.': 'Ma Sói nhắm vào {name}.',
  "The Defender shielded {name}, and the Werewolves' attack failed.":
    'Bảo Vệ đã che chở cho {name}, khiến Ma Sói tấn công thất bại.',
  'The Defender protected {name}.': 'Bảo Vệ đã bảo vệ {name}.',
  'The Accursed Wolf-Father infected {name}, who now hunts with the pack.':
    'Sói Cha Bị Nguyền đã lây nhiễm {name}, nay người này săn mồi cùng bầy sói.',
  'Witch healed {name} from the Werewolves.': 'Phù Thủy đã cứu {name} khỏi Ma Sói.',
  'The Werewolves attacked {name}, but the Elder survived the first wound.':
    'Ma Sói tấn công {name}, nhưng Già Làng đã sống sót qua đòn đầu tiên.',
  "The Defender's shield turned the {who} away from {name}.": 'Khiên của Bảo Vệ đã đẩy lùi {who} khỏi {name}.',
  "{name}, the Elder, survived the {who}'s attack.": '{name}, Già Làng, đã sống sót qua đòn tấn công của {who}.',
  '{name} inherited the Captain badge.': '{name} đã thừa kế huy hiệu Trưởng Làng.',
  '{name} the Hunter held their fire.': 'Thợ Săn {name} đã giữ lại phát súng.',
  'The Hunter held their fire.': 'Thợ Săn đã giữ lại phát súng.',
  '{name} was elected Captain (2x vote).': '{name} đã được bầu làm Trưởng Làng (phiếu x2).',
  'The village voted out {name}, but spared the Village Idiot. {name} can no longer vote.':
    'Dân làng đã treo cổ {name}, nhưng tha cho Thằng Ngốc. {name} không còn quyền bỏ phiếu.',
  'The Werewolves now matched the villagers, and the Game Master called the game for the pack.':
    'Ma Sói đã ngang bằng dân làng, và Quản Trò tuyên bố bầy sói thắng.',
  'Day vote ended in a tie — no one was eliminated.': 'Phiếu bầu ban ngày hòa — không ai bị loại.',

  // Winners
  'The Angel Ascends': 'Thiên Thần Thăng Thiên',
  '{name} fell in the very first round, exactly as they wished, and wins alone.':
    '{name} đã chết ngay vòng đầu tiên như ý nguyện và thắng một mình.',
  'The Angel fell in the very first round, exactly as they wished, and wins alone.':
    'Thiên Thần đã chết ngay vòng đầu tiên như ý nguyện và thắng một mình.',
  'Nobody Is Left in the Hollow': 'Không Còn Ai Sống Sót',
  'The last villagers and the last Werewolves fell together. No side survives to claim the village.':
    'Những dân làng cuối cùng và Ma Sói cuối cùng đã cùng gục ngã. Không phe nào sống sót để làm chủ ngôi làng.',
  'The Piper Leads Them Away': 'Người Thổi Sáo Dẫn Lối',
  'Every soul left in Miller’s Hollow follows {name}’s tune.':
    'Mọi người còn sống ở Miller’s Hollow đều đi theo tiếng sáo của {name}.',
  'The Star-Crossed Lovers Prevail': 'Cặp Đôi Định Mệnh Chiến Thắng',
  '{a} and {b} outlasted both Village and Pack.': '{a} và {b} đã sống sót vượt qua cả dân làng lẫn bầy sói.',
  'The White Werewolf Stands Alone': 'Sói Trắng Độc Tôn',
  '{name} betrayed the pack and outlived everyone in Miller’s Hollow.':
    '{name} đã phản bội bầy sói và sống sót cuối cùng ở Miller’s Hollow.',
  'The Village Survives': 'Dân Làng Chiến Thắng',
  'All Werewolves have been banished from Miller’s Hollow.': 'Toàn bộ Ma Sói đã bị tiêu diệt khỏi Miller’s Hollow.',
  'The Werewolves Claim the Hollow': 'Ma Sói Làm Chủ Ngôi Làng',
  'The last innocent villager has fallen beneath the moon.': 'Dân làng vô tội cuối cùng đã gục ngã dưới ánh trăng.',
  'The pack matched the village in number, and no vote could stop them.':
    'Bầy sói đã ngang bằng số dân làng và không cuộc bỏ phiếu nào có thể ngăn cản.',

  // Errors
  'Deck can only be edited in Lobby.': 'Chỉ có thể chỉnh bộ bài ở phòng chờ.',
  'Table rules can only be edited in Lobby.': 'Chỉ có thể chỉnh luật bàn ở phòng chờ.',
  'Cannot kick mid-game.': 'Không thể đuổi người chơi giữa ván.',
  'Cannot kick the Game Master.': 'Không thể đuổi Quản Trò.',
  'Need at least 4 players (plus GM) to deal roles.': 'Cần ít nhất 4 người chơi (chưa tính Quản Trò) để chia vai.',
  'Too many special roles for current player count.': 'Quá nhiều vai đặc biệt so với số người chơi hiện tại.',
  'Include at least 1 Werewolf.': 'Phải có ít nhất 1 Ma Sói.',
  'The night has already begun.': 'Đêm đã bắt đầu rồi.',
  'Not in Day phase.': 'Không phải ban ngày.',
  'Not in Night phase.': 'Không phải ban đêm.',
  'Invalid Thief swap.': 'Lựa chọn đổi bài của Kẻ Trộm không hợp lệ.',
  'Pick a living player.': 'Hãy chọn một người chơi còn sống.',
  'The Seer already knows their own card.': 'Tiên Tri đã biết lá bài của mình rồi.',
  'The pack never hunts its own.': 'Bầy sói không bao giờ săn đồng loại.',
  'Little Girl is not alive.': 'Cô Bé đã chết.',
  'Nobody to heal: the victim is being infected, not killed.':
    'Không có ai để cứu: nạn nhân đang bị lây nhiễm, không phải bị giết.',
  'Heal potion already used.': 'Bình Cứu đã được dùng rồi.',
  'No werewolf target to heal.': 'Không có nạn nhân của Ma Sói để cứu.',
  'Nobody to heal: the Defender already protected the victim.':
    'Không có ai để cứu: Bảo Vệ đã che chở cho nạn nhân rồi.',
  'Poison potion already used.': 'Bình Độc đã được dùng rồi.',
  'The Wild Child needs someone else to follow.': 'Đứa Trẻ Hoang cần chọn một người khác làm hình mẫu.',
  'The Wolf-Father has already infected someone.': 'Sói Cha Bị Nguyền đã lây nhiễm một người rồi.',
  'Choose the victim first.': 'Hãy chọn nạn nhân trước.',
  'A wolf has died: the Big Bad Wolf no longer hunts alone.': 'Một con sói đã chết: Sói Trùm không thể săn riêng nữa.',
  'Pick a living villager.': 'Hãy chọn một dân làng còn sống.',
  'The pack already chose that player. Pick a second victim.':
    'Bầy sói đã chọn người đó rồi. Hãy chọn nạn nhân thứ hai.',
  'The White Werewolf only hunts alone on even nights.': 'Sói Trắng chỉ săn riêng vào các đêm chẵn.',
  'The White Werewolf can only turn on another Werewolf.': 'Sói Trắng chỉ có thể tấn công một Ma Sói khác.',
  'Pick a living player who is not charmed yet.': 'Hãy chọn một người chơi còn sống chưa bị mê hoặc.',
  'The Piper charms two players a night.': 'Người Thổi Sáo mê hoặc hai người mỗi đêm.',
  'The Stuttering Judge is dead.': 'Thẩm Phán Nói Lắp đã chết.',
  'The Judge has already called a second vote.': 'Thẩm Phán đã gọi bỏ phiếu lần hai rồi.',
  'The Judge has lost their power.': 'Thẩm Phán đã mất năng lực.',
  'Both spare cards are Werewolves — Thief must swap into a Werewolf.':
    'Cả hai lá bài dư đều là Ma Sói — Kẻ Trộm bắt buộc phải đổi sang Ma Sói.',
  'No Werewolf was dealt. The Thief must take the Werewolf card.':
    'Chưa có Ma Sói nào được chia. Kẻ Trộm phải lấy lá Ma Sói.',
  'No pending chain resolution.': 'Không có chuỗi sự kiện nào đang chờ xử lý.',
  'No pending Hunter shot.': 'Không có phát súng Thợ Săn nào đang chờ.',
  'The Hunter must shoot under these table rules.': 'Theo luật bàn hiện tại, Thợ Săn bắt buộc phải bắn.',
  'Target must be alive.': 'Mục tiêu phải còn sống.',
  'Captain must be alive.': 'Trưởng Làng phải còn sống.',
  'Only a living player can be voted out.': 'Chỉ có thể treo cổ người chơi còn sống.',
  'There is no living Scapegoat.': 'Không có Vật Tế Thần nào còn sống.',
  'The Scapegoat has lost their power.': 'Vật Tế Thần đã mất năng lực.',
  'No game in progress.': 'Chưa có ván nào đang diễn ra.',
  'The village still outnumbers the Werewolves.': 'Dân làng vẫn còn đông hơn Ma Sói.',
  'The Hunter can still shoot, so the pack has not won yet.': 'Thợ Săn vẫn còn bắn được, nên bầy sói chưa thắng.',

  // Table rules: Witch, Seer, saves
  'Seer inspected {name} (Werewolf).': 'Tiên Tri đã soi {name} (Ma Sói).',
  'Seer inspected {name} (Not a werewolf).': 'Tiên Tri đã soi {name} (Không phải Ma Sói).',
  'saved twice and could not survive it': 'được cứu hai lần nên không qua khỏi',
  'The Witch cannot heal herself.': 'Phù Thủy không thể tự cứu mình.',
  'The Witch can only heal herself on Night 1.': 'Phù Thủy chỉ có thể tự cứu mình vào Đêm 1.',
  'The Witch can only use one potion per night.': 'Phù Thủy chỉ được dùng một bình mỗi đêm.',
  'The Witch cannot save a Little Girl caught peeking.': 'Phù Thủy không thể cứu Cô Bé bị bắt gặp nhìn trộm.',

  // Table rules: Werewolves, Thief
  'self-destructed by day': 'tự nổ ban ngày',
  'The Accursed Wolf-Father infected {name}, who lost their power and joined the pack.':
    'Sói Cha Bị Nguyền đã lây nhiễm {name}, khiến người này mất năng lực và gia nhập bầy sói.',
  'No wolf kill on Night 1: the pack only meets tonight.': 'Đêm 1 Ma Sói không cắn: đêm nay bầy sói chỉ nhận mặt nhau.',
  'That player is already in the pack.': 'Người chơi này đã ở trong bầy sói rồi.',
  'Wolves cannot self-destruct under these table rules.': 'Theo luật bàn hiện tại, Ma Sói không thể tự nổ.',
  'Pick a living Werewolf.': 'Hãy chọn một Ma Sói còn sống.',
  'Only a Werewolf can self-destruct.': 'Chỉ Ma Sói mới có thể tự nổ.',
  'A spare card is a Werewolf — the Thief must take a Werewolf.':
    'Có lá bài dư là Ma Sói — Kẻ Trộm bắt buộc phải lấy lá Ma Sói.',

  // Table rules: Cupid, Lovers, Defender, Little Girl
  '{a}, {b}, and Cupid ({cupid}) outlasted both Village and Pack.':
    '{a}, {b} và Thần Tình Yêu ({cupid}) đã sống sót vượt qua cả dân làng lẫn bầy sói.',
  '{a} and {b} outlasted both Village and Pack, and Cupid ({cupid}) wins with them.':
    '{a} và {b} đã sống sót vượt qua cả dân làng lẫn bầy sói, và Thần Tình Yêu ({cupid}) cùng chiến thắng.',
  'Cupid cannot link themselves under these table rules.':
    'Theo luật bàn hiện tại, Thần Tình Yêu không thể tự ghép đôi mình.',
  'The Little Girl cannot peek on Night 1.': 'Cô Bé không được nhìn lén vào Đêm 1.',
  'The Defender cannot protect themselves under these table rules.':
    'Theo luật bàn hiện tại, Bảo Vệ không thể tự bảo vệ mình.',

  // Table rules: Votes, Captain, Scapegoat, Village Idiot
  '{name} tore up the Captain badge. The village plays on without a Captain.':
    '{name} đã xé huy hiệu Trưởng Làng. Ngôi làng tiếp tục chơi mà không có Trưởng Làng.',
  'The Captain badge was torn up. The village plays on without a Captain.':
    'Huy hiệu Trưởng Làng đã bị xé. Ngôi làng tiếp tục chơi mà không có Trưởng Làng.',
  '{name} was elected Captain (1.5x vote).': '{name} đã được bầu làm Trưởng Làng (phiếu 1,5).',
  '{name} was elected Captain (tie-breaker).': '{name} đã được bầu làm Trưởng Làng (phá hòa).',
  'The village votes again today.': 'Dân làng bỏ phiếu lại ngay hôm nay.',
  '{name} the Scapegoat barred everyone from voting tomorrow.':
    'Vật Tế Thần {name} đã cấm tất cả mọi người bỏ phiếu vào ngày mai.',
  'The Scapegoat barred everyone from voting tomorrow.':
    'Vật Tế Thần đã cấm tất cả mọi người bỏ phiếu vào ngày mai.',
  '{name} the Scapegoat allowed only {names} to vote tomorrow.':
    'Vật Tế Thần {name} chỉ cho phép {names} bỏ phiếu vào ngày mai.',
  'The Scapegoat allowed only {names} to vote tomorrow.':
    'Vật Tế Thần chỉ cho phép {names} bỏ phiếu vào ngày mai.',
  'The village spared everyone — no one was eliminated.': 'Dân làng tha cho tất cả — không ai bị treo cổ.',
  'Choose who may vote tomorrow.': 'Hãy chọn những người được bỏ phiếu vào ngày mai.',
  'No pending Captain succession.': 'Không có lượt kế nhiệm Trưởng Làng nào đang chờ.',
  'The Captain must name a successor under these table rules.':
    'Theo luật bàn hiện tại, Trưởng Làng bắt buộc phải chọn người kế nhiệm.',
  'No pending Scapegoat voter choice.': 'Không có lượt chọn người bỏ phiếu của Vật Tế Thần nào đang chờ.',
  'The Scapegoat does not pick voters under these table rules.':
    'Theo luật bàn hiện tại, Vật Tế Thần không chọn người bỏ phiếu.',
  'Pick living players who may vote tomorrow.': 'Hãy chọn những người chơi còn sống được bỏ phiếu ngày mai.',
  'The village must eliminate someone unless the vote ties.':
    'Dân làng bắt buộc phải treo cổ một người trừ khi hòa phiếu.',

  // Table rules: Deaths, Hunter, Elder
  '{name} ({role})': '{name} ({role})',
  'The Elder fell. Every villager lost their special powers.':
    'Già Làng đã ngã xuống. Mọi dân làng đều mất năng lực đặc biệt.',
  'The Hunter aimed at {name}.': 'Thợ Săn đã ghim {name}.',
  'The Hunter does not aim at night under these table rules.':
    'Theo luật bàn hiện tại, Thợ Săn không ghim mục tiêu vào ban đêm.',
  'The Hunter cannot aim at themselves.': 'Thợ Săn không thể tự ghim chính mình.',
};
