namespace SmartMess.Business.Calculation;

public static class Money
{
    public static decimal Round(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);

    /// <summary>
    /// Splits a total by weight to 0.01. Leftover paisa go to the largest remainders,
    /// so the parts always add up to the total. Returns zeros when no weight is positive.
    /// </summary>
    public static decimal[] Split(decimal total, IReadOnlyList<decimal> weights)
    {
        var parts = new decimal[weights.Count];
        var weightSum = weights.Sum();
        if (weightSum <= 0 || total <= 0) return parts;

        var remainders = new decimal[weights.Count];
        for (var i = 0; i < weights.Count; i++)
        {
            var exact = total * weights[i] / weightSum;
            parts[i] = Math.Floor(exact * 100) / 100;
            remainders[i] = exact - parts[i];
        }

        var leftover = (int)Math.Round((total - parts.Sum()) * 100);
        foreach (var i in Enumerable.Range(0, weights.Count)
                     .Where(i => weights[i] > 0)
                     .OrderByDescending(i => remainders[i]).ThenBy(i => i)
                     .Take(leftover))
            parts[i] += 0.01m;

        return parts;
    }
}
