import tkinter as tk
from tkinter import messagebox
from tunewave import TuneWave, Song

class TuneWaveApp:
    def __init__(self, root):
        self.player = TuneWave()
        self.next_id = 1
        root.title("TuneWave Music Player")
        root.geometry("760x560")
        root.configure(bg="#121212")

        # Kuch gaane pehle se daal diye
        for title, artist in [("Dil", "Atif"), ("Dilbar", "Neha"),
                              ("Disco", "Arijit"), ("Tum Hi Ho", "Arijit"),
                              ("Kesariya", "Arijit"), ("Pasoori", "Ali Sethi")]:
            self.player.addSong(Song(self.next_id, title, artist))
            self.next_id += 1

        self.player.addRelation("Atif", "Arijit")
        self.player.addRelation("Arijit", "Shreya")
        self.player.addRelation("Atif", "Neha")
        self.player.addRelation("Neha", "Shreya")

        # Title
        tk.Label(root, text="🎵 TuneWave", font=("Arial", 24, "bold"),
                 bg="#121212", fg="#FF2E88").pack(pady=10)

        self.now_label = tk.Label(root, text="", font=("Arial", 16, "bold"),
                                  bg="#121212", fg="white")
        self.now_label.pack()

        self.status = tk.Label(root, text="", bg="#121212", fg="#aaaaaa")
        self.status.pack(pady=4)

        # Controls
        controls = tk.Frame(root, bg="#121212")
        controls.pack(pady=8)
        for text, cmd in [("⏮ Previous", self.previous), ("⏭ Next", self.next_song),
                          ("▶ Play Next", self.play_next), ("↩ Back", self.back),
                          ("🔁 Repeat: OFF", self.toggle_repeat)]:
            btn = tk.Button(controls, text=text, command=cmd, width=14,
                            bg="#FF2E88", fg="black", font=("Arial", 10, "bold"))
            btn.pack(side="left", padx=4)
            if "Repeat" in text:
                self.repeat_btn = btn

        # Playlist + side info
        middle = tk.Frame(root, bg="#121212")
        middle.pack(fill="both", expand=True, padx=16)

        left = tk.Frame(middle, bg="#121212")
        left.pack(side="left", fill="both", expand=True)
        tk.Label(left, text="Playlist", bg="#121212", fg="white",
                 font=("Arial", 12, "bold")).pack(anchor="w")
        self.playlist_box = tk.Listbox(left, bg="#1e1e1e", fg="white",
                                       font=("Arial", 12), height=10)
        self.playlist_box.pack(fill="both", expand=True)

        right = tk.Frame(middle, bg="#121212")
        right.pack(side="right", fill="both", expand=True, padx=(16, 0))
        tk.Label(right, text="Up Next / History / Search", bg="#121212",
                 fg="white", font=("Arial", 12, "bold")).pack(anchor="w")
        self.info_box = tk.Listbox(right, bg="#1e1e1e", fg="#FF2E88",
                                   font=("Arial", 11), height=10)
        self.info_box.pack(fill="both", expand=True)

        # Add song form
        form = tk.Frame(root, bg="#121212")
        form.pack(pady=10)
        tk.Label(form, text="Title:", bg="#121212", fg="white").pack(side="left")
        self.title_entry = tk.Entry(form, width=18)
        self.title_entry.pack(side="left", padx=4)
        tk.Label(form, text="Artist:", bg="#121212", fg="white").pack(side="left")
        self.artist_entry = tk.Entry(form, width=18)
        self.artist_entry.pack(side="left", padx=4)
        tk.Button(form, text="➕ Add Song", command=self.add_song,
                  bg="#FF2E88", font=("Arial", 10, "bold")).pack(side="left", padx=4)
        tk.Button(form, text="🗑 Remove Selected", command=self.remove_song,
                  bg="#ff5555", font=("Arial", 10, "bold")).pack(side="left", padx=4)
        tk.Button(form, text="📋 Add to Up Next", command=self.add_up_next,
                  bg="#ffaa00", font=("Arial", 10, "bold")).pack(side="left", padx=4)

        # Search + recommendations
        search = tk.Frame(root, bg="#121212")
        search.pack(pady=(0, 12))
        tk.Label(search, text="Search:", bg="#121212", fg="white").pack(side="left")
        self.search_entry = tk.Entry(search, width=22)
        self.search_entry.pack(side="left", padx=4)
        self.search_entry.bind("<KeyRelease>", lambda e: self.search())
        tk.Label(search, text="Artist:", bg="#121212", fg="white").pack(side="left")
        self.artist_search = tk.Entry(search, width=16)
        self.artist_search.pack(side="left", padx=4)
        tk.Button(search, text="✨ Recommend", command=self.recommend,
                  bg="#FF2E88", font=("Arial", 10, "bold")).pack(side="left", padx=4)

        self.refresh()

    # ---------- helpers ----------
    def songs(self):
        result, node = [], self.player.head
        while node:
            result.append(node.song)
            node = node.next
        return result

    def selected_song(self):
        sel = self.playlist_box.curselection()
        return self.songs()[sel[0]] if sel else None

    def refresh(self, info=None):
        self.playlist_box.delete(0, tk.END)
        for song in self.songs():
            mark = "▶ " if song is self.player.now_playing else "   "
            self.playlist_box.insert(tk.END, f"{mark}{song.title} - {song.artist}")

        now = self.player.now_playing
        self.now_label.config(text=f"Now Playing: {now}" if now else "No song")

        self.info_box.delete(0, tk.END)
        if info is not None:
            for line in info:
                self.info_box.insert(tk.END, line)
            return
        self.info_box.insert(tk.END, "— Up Next —")
        for song in self.player.up_next:
            self.info_box.insert(tk.END, f"  {song.title}")
        self.info_box.insert(tk.END, "— History (last 10) —")
        for song in reversed(self.player.history):
            self.info_box.insert(tk.END, f"  {song.title}")

    # ---------- buttons ----------
    def next_song(self):
        result = self.player.next()
        self.status.config(text="Playlist ended" if result == "end" else "")
        self.refresh()

    def previous(self):
        self.player.previous()
        self.refresh()

    def play_next(self):
        result = self.player.playNext()
        self.status.config(text="Playlist ended" if result == "end" else "")
        self.refresh()

    def back(self):
        result = self.player.back()
        self.status.config(text="No history yet" if result == "no history" else "")
        self.refresh()

    def toggle_repeat(self):
        on = self.player.toggleRepeat()
        self.repeat_btn.config(text=f"🔁 Repeat: {'ON' if on else 'OFF'}")

    def add_song(self):
        title = self.title_entry.get().strip()
        artist = self.artist_entry.get().strip()
        if not title or not artist:
            messagebox.showwarning("TuneWave", "Title aur Artist dono likho")
            return
        self.player.addSong(Song(self.next_id, title, artist))
        self.next_id += 1
        self.title_entry.delete(0, tk.END)
        self.artist_entry.delete(0, tk.END)
        self.refresh()

    def remove_song(self):
        song = self.selected_song()
        if song:
            self.player.removeSong(song.id)
            self.refresh()

    def add_up_next(self):
        song = self.selected_song()
        if song:
            self.player.addToUpNext(song.id)
            self.refresh()

    def search(self):
        prefix = self.search_entry.get().strip()
        if not prefix:
            self.refresh()
            return
        results = self.player.prefixSearch(prefix)
        self.refresh(info=["— Search Results —"] +
                     ([f"  {t}" for t in results] or ["  No match"]))

    def recommend(self):
        artist = self.artist_search.get().strip()
        results = self.player.recommendArtists(artist)
        self.refresh(info=[f"— Recommended for {artist} —"] +
                     ([f"  {a}" for a in results] or ["  No recommendation"]))

if __name__ == "__main__":
    root = tk.Tk()
    TuneWaveApp(root)
    root.mainloop()