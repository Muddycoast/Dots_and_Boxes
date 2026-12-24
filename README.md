# Dots & Boxes Online
A responsive two-player browser game for iPhones. No app installation, accounts, external JavaScript libraries, or database required.

## Play on two iPhones on the same Wi-Fi
1. Extract this ZIP on a Mac or PC. Install Node.js 18 or newer if it is not already installed (https://nodejs.org/).
2. Open Terminal in the extracted `dots-and-boxes` folder. On a Mac, if extracted to Downloads:
   ```sh
   cd ~/Downloads/dots-and-boxes
   npm start
   ```
3. On a Mac, open System Settings > Wi-Fi > Details next to the connected network > TCP/IP, and find the IPv4 address. (You can also run `ipconfig getifaddr en0` in Terminal; the Wi-Fi interface may differ on some Macs.) On Windows, run `ipconfig` and find the Wi-Fi IPv4 address.
4. Connect both iPhones to the same Wi-Fi as the computer. In Safari on both phones, open `http://YOUR-COMPUTER-IP:3000` (example only: `http://192.168.1.20:3000`). If prompted, allow incoming connections for Node on the computer. Guest networks may block device-to-device connections.
5. Type the same unused four-digit code on both phones, or generate a room code on one phone and enter it on the second. Either player can choose board dimensions from 2×2 through 8×8 and their own color. Tap Start game. Tap the gaps between dots to draw lines.
6. Keep the computer running while playing. Stop the server with Control+C when finished.

## Play from different Wi-Fi networks
Deploy the complete folder (not just index.html) to a Node.js web host, using `npm start` as the start command and a single running server instance. It listens on the host-provided PORT. Share the host's public HTTPS URL with both players. No environment variables or database are required. Hosting may require an account and may incur charges; use a parent/guardian's help if needed. Static-only hosts cannot run this game's backend. Do not expose your home computer by forwarding router ports.

## New in version 1.1
- Switch between light and dark mode using the header button; each device remembers its own choice.
- Edit and save your display nickname in the room, even during a game. Both players see the new name.
- Thicker lines and a gold outline on the most recent move, synchronized between devices.

## New in version 1.2
- Claimed boxes show the first letter of the owner’s display nickname on both screens. Changing a name updates its initials.
- Head-to-head wins and ties are counted across completed rounds in the same room with the same players. Leaving, a room expiring, or a server restart resets the tally.
- The winner sees animated fireworks; the losing player sees a sad face and “Better luck next time.” Ties get a separate message. Reduced-motion preferences disable the fireworks animation.
- Patterned backgrounds, refined menus, and board-size details; the playing board remains simple.

## Rules
- Two players alternate drawing one horizontal or vertical line.
- Completing one or two boxes gives you their points and another turn.
- The player with the most boxes wins. Ties are possible.
- After a game, either player can return to the lobby and change settings.

## Notes
- The server holds rooms in memory. A restart clears all rooms; inactive rooms expire after six hours. A closed tab does not automatically release its seat; use Leave before closing the game or choose a new room code. Reloading the same tab normally restores its session.
- Four-digit codes are casual game invitations, not secure passwords. Don't enter personal information. Anyone who guesses a code before the second player joins could take the open seat. The server assigns random session tokens to prevent players from acting on each other's behalf.
- `npm test` runs the included integration test. No actual iPhone or Safari testing has been performed.
