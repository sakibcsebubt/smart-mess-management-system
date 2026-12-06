namespace SmartMess.Data.Entities;

/// <summary>Financial records are never physically deleted.</summary>
public abstract class FinancialRecord
{
    public int Id { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public int CreatedById { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public class ExpenseCategory
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public CategoryGroup Group { get; set; }
    public bool IncludeInMealRate { get; set; }
    public bool IsActive { get; set; } = true;
}

public class BazarTransaction : FinancialRecord
{
    public DateOnly Date { get; set; }
    public int? PurchasedById { get; set; }
    public Member? PurchasedBy { get; set; }

    /// <summary>Member whose deposit was used. Null means the shared fund.</summary>
    public int? PaidById { get; set; }
    public Member? PaidBy { get; set; }
    public required string PaymentMethod { get; set; }
    public string? Notes { get; set; }
    public Guid? ReceiptId { get; set; }
    public StoredFile? Receipt { get; set; }
    public decimal Total { get; set; }
    public List<BazarItem> Items { get; set; } = [];
}

public class BazarItem
{
    public int Id { get; set; }
    public int BazarTransactionId { get; set; }
    public BazarTransaction Transaction { get; set; } = null!;
    public int CategoryId { get; set; }
    public ExpenseCategory Category { get; set; } = null!;
    public required string Name { get; set; }
    public decimal Quantity { get; set; }
    public required string Unit { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal Total { get; set; }
}

public class BazarDeposit : FinancialRecord
{
    public int MemberId { get; set; }
    public Member Member { get; set; } = null!;
    public DepositKind Kind { get; set; } = DepositKind.Deposit;
    public DateOnly Date { get; set; }
    public decimal Amount { get; set; }
    public required string PaymentMethod { get; set; }
    public string? Description { get; set; }
}

/// <summary>House rent, Khala salary or a utility/household expense.</summary>
public class Bill : FinancialRecord
{
    public BillKind Kind { get; set; }

    /// <summary>Accounting month as yyyyMM.</summary>
    public int Period { get; set; }
    public DateOnly Date { get; set; }
    public DateOnly? DueDate { get; set; }
    public int? CategoryId { get; set; }
    public ExpenseCategory? Category { get; set; }

    /// <summary>Khala, landlord or company name. Empty when not given, so the unique index works.</summary>
    public string Payee { get; set; } = "";
    public decimal BaseAmount { get; set; }

    /// <summary>Additional house charges on top of the rent.</summary>
    public decimal AdditionalAmount { get; set; }
    public decimal Total { get; set; }
    public ShareRule ShareRule { get; set; }
    public string? Notes { get; set; }
    public Guid? ReceiptId { get; set; }
    public StoredFile? Receipt { get; set; }
    public List<BillShare> Shares { get; set; } = [];
    public List<BillPayout> Payouts { get; set; } = [];
}

/// <summary>Stored for custom sharing only. Other rules are calculated.</summary>
public class BillShare
{
    public int Id { get; set; }
    public int BillId { get; set; }
    public int MemberId { get; set; }
    public Member Member { get; set; } = null!;
    public decimal Amount { get; set; }
}

/// <summary>Money the mess paid out against a bill.</summary>
public class BillPayout : FinancialRecord
{
    public int BillId { get; set; }
    public Bill Bill { get; set; } = null!;
    public DateOnly Date { get; set; }
    public decimal Amount { get; set; }
    public required string PaymentMethod { get; set; }
    public string? Notes { get; set; }
}

public class MemberPayment : FinancialRecord
{
    public int MemberId { get; set; }
    public Member Member { get; set; } = null!;
    public DateOnly Date { get; set; }
    public PaymentType Type { get; set; }

    /// <summary>Positive, except adjustments, which are negative when they charge the member.</summary>
    public decimal Amount { get; set; }
    public required string PaymentMethod { get; set; }
    public string? Description { get; set; }
}

public class MonthlySettlement
{
    public int Id { get; set; }
    public int Period { get; set; }
    public DateTimeOffset ClosedAt { get; set; }
    public int ClosedById { get; set; }

    /// <summary>The full calculation as it was when the month was closed.</summary>
    public required string SnapshotJson { get; set; }
    public DateTimeOffset? ReopenedAt { get; set; }
    public string? ReopenReason { get; set; }
}
