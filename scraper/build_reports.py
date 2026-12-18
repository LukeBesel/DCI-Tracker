"""Rebuild private reports locally without fetching or touching the public site."""
import build_data
import build_judges
import build_wgi


def main():
    events = build_data.load_events()
    build_data.build_captions(events)
    build_data.build_recaps(events)
    build_wgi.build_captions()
    build_judges.main()


if __name__ == "__main__":
    main()
