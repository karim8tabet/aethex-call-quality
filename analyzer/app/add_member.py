"""Add a signed-up user to an organization: python -m app.add_member EMAIL [--role owner]

There is no "invite" screen yet, so an owner adds people with this local admin command.
New accounts belong to no organization and see nothing until they are added.
"""

import argparse

from app.worker import connect

# The organization created by supabase/seed.sql.
SEED_ORG_ID = "00000000-0000-4000-8000-000000000001"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Add a user to an organization.")
    parser.add_argument("email")
    parser.add_argument("--role", choices=["owner", "admin", "viewer"], default="viewer")
    parser.add_argument("--org", default=SEED_ORG_ID)
    args = parser.parse_args(argv)

    client = connect()
    users = client.auth.admin.list_users()
    user = next((u for u in users if (u.email or "").lower() == args.email.lower()), None)
    if user is None:
        print(f"No account for {args.email}. Sign up on the website first.")
        return 1

    client.table("memberships").upsert(
        {"org_id": args.org, "user_id": user.id, "role": args.role}
    ).execute()
    print(f"{args.email} is now {args.role} of {args.org}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
