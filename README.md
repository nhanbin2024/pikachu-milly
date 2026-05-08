## Bản Easy Background
https://pikachu-milly.vercel.app/
- Level 1 dễ hơn nhiều: 6x8, ít loại nhân vật.
- 20 hint.
- Thời gian dài hơn.
- Nền đen đã thay bằng ảnh Pokémon hiện đại.
- Màn đầu không có ô trống gây rối.

# Pikachu Deluxe 50 Levels

Bản full hơn:
- 50 màn Classic.
- Endless mode.
- Boss level mỗi 10 màn.
- Combo.
- Hiệu ứng nổ khi nối đúng.
- Rank S/A/B/C.
- Lưu tiến trình bằng localStorage.
- Nút Hint, Mix, Pause, Sound.
- Tối ưu mobile.
- UI kiểu Pikachu PC cũ.
- Hỗ trợ nhạc MP3 tự thêm vào.

## Chạy game

Mở trực tiếp:

```text
index.html
```

## Cách thêm nhạc phim Pikachu/Pokémon của bạn

Vì nhạc Pokémon/Pikachu có bản quyền, project không đính kèm sẵn file nhạc đó.

Bạn hãy tự tạo thư mục:

```text
music/
```

Sau đó bỏ các file MP3 vào đúng tên:

```text
music/pokemon_theme.mp3
music/pokemon_center.mp3
music/pokemon_route.mp3
music/pokemon_battle.mp3
```

Game sẽ tự ưu tiên phát các file này. Nếu không có file, game sẽ phát nhạc nền tự tạo an toàn bản quyền.

## Deploy

Upload cả thư mục lên:
- Netlify
- Vercel
- GitHub Pages

Nếu bạn dùng nhạc riêng, nhớ upload cả thư mục `music`.


## Nhạc đã tích hợp
- Cari Pokemon Remix MP3 đã được gắn vào game.
- Game sẽ tự phát nhạc khi bắt đầu chơi.
