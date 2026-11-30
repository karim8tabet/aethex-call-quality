"""Starting guesses for call quality thresholds and filler words."""

# Starting guess: replies slower than this delay are marked slow.
SLOW_REPLY_S = 1.5
# Starting guess: a caller waiting longer without an agent reply means no reply.
NO_REPLY_WAIT_S = 3.0
# Starting guess: caller speech shorter than this is a backchannel.
MIN_INTERRUPTION_S = 0.7
# Starting guess: the agent should stop within this many seconds of an interruption.
HANDLED_WITHIN_S = 1.0
# Starting guess: these lowercase English, French, and Arabic tokens are fillers.
FILLER_WORDS: frozenset[str] = frozenset(
    {
        "mhm",
        "mm",
        "hmm",
        "uh-huh",
        "ok",
        "okay",
        "yeah",
        "yes",
        "yep",
        "right",
        "sure",
        "ah",
        "oh",
        "uh",
        "um",
        "oui",
        "ouais",
        "d'accord",
        "euh",
        "hein",
        "bon",
        "voil\u00e0",
        # Arabic: yes, ah, yeah (two spellings), okay, alright
        "\u0646\u0639\u0645",
        "\u0627\u0647",
        "\u0622\u0647",
        "\u0627\u064a\u0648\u0647",
        "\u0623\u064a\u0648\u0647",
        "\u0637\u064a\u0628",
        "\u0645\u0627\u0634\u064a",
    }
)
