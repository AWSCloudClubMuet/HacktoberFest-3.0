from collections import deque

class Song:
    def __init__(self, song_id, title, artist):
        self.id = song_id
        self.title = title
        self.artist = artist

    def __repr__(self):
        return f"{self.title} by {self.artist}"

# ---------- Milestone 1: Doubly Linked List node ----------
class Node:
    def __init__(self, song):
        self.song = song
        self.prev = None
        self.next = None

# ---------- Milestone 3: BST node ----------
class BSTNode:
    def __init__(self, title, song_id):
        self.title = title
        self.song_id = song_id
        self.left = None
        self.right = None

class TuneWave:
    def __init__(self):
        # Milestone 1
        self.head = None
        self.tail = None
        self.current = None          # playlist ki position
        self.song_map = {}           # Hash Map: songId -> Node
        self.repeat = False

        # Milestone 2
        self.up_next = deque()       # Queue
        self.history = []            # Stack, sirf last 10
        self.now_playing = None

        # Milestone 3
        self.bst_root = None
        self.graph = {}              # artist -> set of related artists

    # ================= Milestone 1 =================
    def addSong(self, song, song_id=None):
        # addSong(title, songId) wala version, sirf search ke liye
        if isinstance(song, str):
            self._bst_insert(song, song_id)
            return True

        # addSong(song) wala version, playlist ke liye
        if song.id in self.song_map:   # duplicate allowed nahi
            return False

        node = Node(song)
        if self.tail is None:
            self.head = self.tail = self.current = node
        else:
            node.prev = self.tail
            self.tail.next = node
            self.tail = node

        self.song_map[song.id] = node
        self._bst_insert(song.title, song.id)

        if self.now_playing is None:
            self.now_playing = song
        return True

    def removeSong(self, song_id):
        node = self.song_map.get(song_id)
        if node is None:
            return False

        if node.prev:
            node.prev.next = node.next
        else:
            self.head = node.next

        if node.next:
            node.next.prev = node.prev
        else:
            self.tail = node.prev

        if self.current is node:
            self.current = node.next or node.prev

        del self.song_map[song_id]
        return True

    def next(self):
        if self.current is None:
            return "end"
        if self.current.next is not None:
            self._push_history(self.now_playing)
            self.current = self.current.next
            self.now_playing = self.current.song
            return self.now_playing
        # aakhri gaane par hain
        if self.repeat:
            self._push_history(self.now_playing)
            self.current = self.head
            self.now_playing = self.current.song
            return self.now_playing
        return "end"

    def previous(self):
        if self.current is None or self.current.prev is None:
            return self.now_playing
        self._push_history(self.now_playing)
        self.current = self.current.prev
        self.now_playing = self.current.song
        return self.now_playing

    def toggleRepeat(self):
        self.repeat = not self.repeat
        return self.repeat

    # ================= Milestone 2 =================
    def _push_history(self, song):
        if song is None:
            return
        self.history.append(song)
        if len(self.history) > 10:     # sirf last 10
            self.history.pop(0)        # sab se purana nikalo

    def addToUpNext(self, song_id):
        node = self.song_map.get(song_id)
        if node is None:
            return False
        self.up_next.append(node.song)
        return True

    def playNext(self):
        # Up Next pehle chalega, playlist nahi hilegi
        if self.up_next:
            self._push_history(self.now_playing)
            self.now_playing = self.up_next.popleft()
            return self.now_playing
        return self.next()

    def back(self):
        if not self.history:
            return "no history"
        self.now_playing = self.history.pop()   # top wala, aur nikal gaya
        return self.now_playing

    # ================= Milestone 3: BST =================
    def _bst_insert(self, title, song_id):
        if self.bst_root is None:
            self.bst_root = BSTNode(title, song_id)
            return
        node = self.bst_root
        while True:
            if title.lower() < node.title.lower():
                if node.left is None:
                    node.left = BSTNode(title, song_id)
                    return
                node = node.left
            elif title.lower() > node.title.lower():
                if node.right is None:
                    node.right = BSTNode(title, song_id)
                    return
                node = node.right
            else:
                node.song_id = song_id
                return

    def findSong(self, title):
        node = self.bst_root
        while node:
            if title.lower() == node.title.lower():
                return node.song_id
            node = node.left if title.lower() < node.title.lower() else node.right
        return None

    def prefixSearch(self, prefix):
        result = []
        prefix = prefix.lower()

        def search(node):
            if node is None:
                return
            title = node.title.lower()
            # left side sirf tab dekho jab wahan match mumkin ho
            if prefix < title or title.startswith(prefix):
                search(node.left)
            if title.startswith(prefix):
                result.append(node.title)
            if prefix > title or title.startswith(prefix):
                search(node.right)

        search(self.bst_root)
        return sorted(result)

    # ================= Milestone 3: Graph =================
    def addRelation(self, artist_a, artist_b):
        self.graph.setdefault(artist_a, set()).add(artist_b)
        self.graph.setdefault(artist_b, set()).add(artist_a)

    def recommendArtists(self, artist):
        direct = self.graph.get(artist, set())
        recommended = set()
        for friend in direct:
            for friend_of_friend in self.graph.get(friend, set()):
                if friend_of_friend != artist and friend_of_friend not in direct:
                    recommended.add(friend_of_friend)
        return sorted(recommended)

# ================= Demo =================
if __name__ == "__main__":
    player = TuneWave()

    player.addSong(Song(1, "Dil", "Atif"))
    player.addSong(Song(2, "Dilbar", "Neha"))
    player.addSong(Song(3, "Disco", "Arijit"))
    player.addSong(Song(2, "Dilbar", "Neha"))   # duplicate, nahi jurega

    print("Now:", player.now_playing)            # Dil
    print("Next:", player.next())                # Dilbar
    print("Next:", player.next())                # Disco
    print("Next:", player.next())                # end
    player.toggleRepeat()
    print("Repeat Next:", player.next())         # Dil, wapas pehla
    print("Previous:", player.previous())        # Disco

    player.addToUpNext(1)
    print("Up Next:", player.playNext())         # Dil, playlist nahi hili
    print("Back:", player.back())                # pichla gaana

    print("Find Dilbar:", player.findSong("Dilbar"))       # 2
    print("Search Di:", player.prefixSearch("Di"))         # Dil, Dilbar, Disco

    player.addRelation("Atif", "Arijit")
    player.addRelation("Arijit", "Shreya")
    player.addRelation("Atif", "Neha")
    print("Recommend for Atif:", player.recommendArtists("Atif"))  # Shreya

    player.removeSong(3)
    print("Removed Disco, Next:", player.next())