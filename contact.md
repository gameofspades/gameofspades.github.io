---
title: "Contact Us"
seo_title: "Contact Us | Game of Spades"
description: "Report a problem with the Spades game, suggest a house rule, or correct something in an article."
permalink: /contact/
---

Is something not working? Is your family's favorite house rule missing? We would like to hear from you.

{% if site.contact_email and site.contact_email != "" %}
## Email

Write to us at [{{ site.contact_email }}](mailto:{{ site.contact_email }}).

{% endif %}
## Message us on GitHub

You can [open a message on our GitHub page]({{ site.github_repo }}/issues/new). You need a free GitHub account. **Messages there are public**, so please do not include private details such as your phone number or address.

## Reporting a game problem

These details help us find the cause:

- Your device and browser, such as Chrome on an Android phone
- The house rules you had switched on
- The bids, and the card you tried to play
- What happened, and what you expected

If the game doesn't let you lead a spade, check first whether spades are broken. The [rules page](/spades-rules/) explains how that works.
