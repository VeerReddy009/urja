# What assumptions did I make?

While working on the assignment, I assumed that the internal portal APIs I found through the browser's network requests were the correct source of data, even though they aren't publicly documented. I also assumed that storing the login credentials in environment variables and keeping the authenticated session in memory would be sufficient for the scope of this take-home assignment. Another assumption I made was that returning clean, normalized field names would make the API easier to consume than exposing the raw portal response directly.

# Which part was the most difficult, and how did I get unstuck?

The most challenging part was retrieving the complete meter details. Initially, I expected all the required information to come from a single request, but after investigating the application's network activity, I realized the data was spread across multiple sources. Some information was embedded in the server-rendered HTML, while additional details like geo-location and energy data were fetched through separate API calls. Once I understood this flow, I combined the responses from all three sources into a single API response.

# If I had another day, what would I improve?

If I had more time, my first priority would be adding a comprehensive automated test suite covering both the service layer and the API endpoints. I would also introduce caching with an appropriate expiration strategy to reduce unnecessary requests to the upstream portal, especially for meter listing and detail endpoints. Finally, I would improve observability by adding structured request logging, upstream latency metrics, and authentication refresh tracking to make troubleshooting and monitoring much easier.

# What mistake did I make while solving this?

One mistake I made early on was assuming that the meter detail endpoint could be implemented using a single upstream request. That assumption resulted in an incomplete first implementation. After inspecting the application's behavior more carefully, I corrected the design by combining data from the rendered HTML along with the geo and energy API endpoints.

# If I were reviewing my own submission, what would I criticize?

  I would point out that the current in-memory session management works well for a local development environment but isn't suitable for a production deployment with multiple application instances. In addition, the retry logic for upstream requests is fairly basic, and I didn't have enough time to implement optional improvements such as hierarchy-specific query endpoints or a simple frontend client.