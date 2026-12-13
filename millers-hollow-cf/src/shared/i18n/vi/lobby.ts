/** Vietnamese phrases for the lobby area, keyed by the exact English text. */
export const VI_LOBBY: Record<string, string> = {
  // SeatRequests
  'Seat requests': 'Yêu cầu lấy lại chỗ',
  'is on a new device and wants back in.': 'đang dùng thiết bị mới và muốn vào lại.',
  'Only give a seat to the person it belongs to: they will see that card.':
    'Chỉ giao chỗ cho đúng người: họ sẽ thấy lá bài đó.',
  'Give {name}’s seat': 'Giao chỗ của {name}',
  'Turn down': 'Từ chối',
  'Or another offline seat:': 'Hoặc chỗ ngoại tuyến khác:',
  'Offline seats:': 'Các chỗ đang ngoại tuyến:',
  'Every seat is connected. Ask them to close the game on their old device first, then their seat shows up here.':
    'Tất cả chỗ đều đang kết nối. Nhờ họ đóng trò chơi trên thiết bị cũ trước, chỗ của họ sẽ hiện ở đây.',

  // LobbyView: toggle labels & presets
  'Two Sisters': 'Hai Chị Em',
  'Three Brothers': 'Ba Anh Em',
  'First game': 'Ván đầu tiên',
  'Seer and Witch only. The easiest table to run and to learn.':
    'Chỉ có Tiên Tri và Phù Thủy. Dễ quản trò và dễ làm quen nhất.',
  Classic: 'Cổ điển',
  'The base box: Seer, Witch, Hunter, Cupid and the Little Girl.':
    'Bộ cơ bản: Tiên Tri, Phù Thủy, Thợ Săn, Thần Tình Yêu và Cô Bé.',
  'Village allies': 'Đồng minh dân làng',
  'A stronger village: Defender, Elder, the Sisters and the Scapegoat join the classics.':
    'Phe dân mạnh hơn: thêm Bảo Vệ, Già Làng, Hai Chị Em và Vật Tế Thần vào bộ cơ bản.',
  'Wild night': 'Đêm hỗn loạn',
  'Loyalties shift: Wild Child, Wolf-Hound, Raven, Big Bad Wolf and the Piper.':
    'Phe phái đổi chiều: Đứa Trẻ Hoang, Chó Sói, Con Quạ, Sói Trùm và Người Thổi Sáo.',
  'Pick a starting deck sized to your table, then adjust it below.':
    'Chọn một bộ bài khởi đầu phù hợp số người, rồi tùy chỉnh bên dưới.',
  '{description} Left out at {count} players: {names}.': '{description} Tạm bỏ khi có {count} người chơi: {names}.',

  // LobbyView: blockers & balance meter
  'Need at least {min} players to deal ({count} joined).': 'Cần ít nhất {min} người chơi để chia bài (đã vào {count}).',
  '{cards} role cards for {seats} seats. Remove 1 role or wait for more players.':
    '{cards} lá vai cho {seats} chỗ. Bỏ bớt 1 vai hoặc chờ thêm người chơi.',
  '{cards} role cards for {seats} seats. Remove {excess} roles or wait for more players.':
    '{cards} lá vai cho {seats} chỗ. Bỏ bớt {excess} vai hoặc chờ thêm người chơi.',
  'Waiting for players': 'Đang chờ người chơi',
  'Too many roles': 'Quá nhiều vai',
  Balanced: 'Cân bằng',
  'Wolf-Favored': 'Lợi thế Ma Sói',
  'Village-Favored': 'Lợi thế dân làng',
  'Favors Werewolves': 'Lợi thế Ma Sói',
  'Favors Village': 'Lợi thế dân làng',
  'Deck balance': 'Cân bằng bộ bài',

  // LobbyView: roster
  'The Game Master removed you from this room. Ask them for a fresh invite to rejoin.':
    'Quản Trò đã mời bạn rời khỏi phòng. Hãy xin lời mời mới để vào lại.',
  '{count} Player Joined': '{count} người chơi đã vào',
  '{count} Players Joined': '{count} người chơi đã vào',
  Invite: 'Mời',
  'Waiting for friends to join room': 'Đang chờ bạn bè vào phòng',
  You: 'Bạn',
  offline: 'ngoại tuyến',
  Remove: 'Xóa',
  'Remove {name}': 'Xóa {name}',

  // LobbyView: deck builder
  'Choose the Roles': 'Chọn các vai',
  'Roles in This Game': 'Các vai trong ván này',
  'Quick start': 'Chọn nhanh',
  Werewolves: 'Ma Sói',
  'Explain {role}': 'Xem chi tiết {role}',
  'Hunt together each night': 'Cùng đi săn mỗi đêm',
  'One fewer Werewolf': 'Bớt 1 Ma Sói',
  'One more Werewolf': 'Thêm 1 Ma Sói',
  '{wolves} Werewolves against {villagers} villagers: the pack starts level with the village.':
    '{wolves} Ma Sói đấu với {villagers} dân làng: bầy sói ngang số dân làng ngay từ đầu.',
  'Suggested for {count} players: 1 Werewolf.': 'Gợi ý cho {count} người chơi: 1 Ma Sói.',
  'Suggested for {count} players: {wolves} Werewolves.': 'Gợi ý cho {count} người chơi: {wolves} Ma Sói.',
  'Use {count}': 'Dùng {count}',
  'In play': 'Đang dùng',
  On: 'Bật',
  Off: 'Tắt',
  'Table rules': 'Luật bàn',
  'Hunter may hold fire': 'Thợ Săn có thể không bắn',
  'Off = the Hunter must shoot (official rule).': 'Tắt = Thợ Săn bắt buộc phải bắn (luật chính thức).',
  'Show fewer roles': 'Ẩn bớt vai',
  'More roles ({count})': 'Thêm vai ({count})',
  'More roles ({count}) · {inPlay} in play': 'Thêm vai ({count}) · {inPlay} đang dùng',
  Plus: 'Cộng thêm',
  '{count} Simple Villager': '{count} Dân Làng',
  '{count} Simple Villagers': '{count} Dân Làng',
  'and 2 spare cards for the Thief': 'và 2 lá bài dự phòng cho Kẻ Trộm',
  'Deal the cards': 'Chia bài',
  'Waiting for the Game Master to deal roles…': 'Đang chờ Quản Trò chia vai…',
};
