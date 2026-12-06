using Microsoft.EntityFrameworkCore;
using SmartMess.Data.Entities;

namespace SmartMess.Data;

public class MessDbContext(DbContextOptions<MessDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Member> Members => Set<Member>();
    public DbSet<MealType> MealTypes => Set<MealType>();
    public DbSet<Meal> Meals => Set<Meal>();
    public DbSet<ExpenseCategory> ExpenseCategories => Set<ExpenseCategory>();
    public DbSet<BazarTransaction> BazarTransactions => Set<BazarTransaction>();
    public DbSet<BazarItem> BazarItems => Set<BazarItem>();
    public DbSet<BazarDeposit> BazarDeposits => Set<BazarDeposit>();
    public DbSet<Bill> Bills => Set<Bill>();
    public DbSet<BillShare> BillShares => Set<BillShare>();
    public DbSet<BillPayout> BillPayouts => Set<BillPayout>();
    public DbSet<MemberPayment> MemberPayments => Set<MemberPayment>();
    public DbSet<MonthlySettlement> MonthlySettlements => Set<MonthlySettlement>();
    public DbSet<ActivityLog> ActivityLogs => Set<ActivityLog>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<SystemSettings> SystemSettings => Set<SystemSettings>();
    public DbSet<StoredFile> StoredFiles => Set<StoredFile>();

    protected override void ConfigureConventions(ModelConfigurationBuilder builder)
    {
        builder.Properties<decimal>().HavePrecision(18, 2);
        builder.Properties<string>().HaveMaxLength(300);
        builder.Properties<UserRole>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<CategoryGroup>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<BillKind>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<ShareRule>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<DepositKind>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<PaymentType>().HaveConversion<string>().HaveMaxLength(30);
        builder.Properties<LogAction>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<NotificationType>().HaveConversion<string>().HaveMaxLength(20);
    }

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>(e =>
        {
            e.Property(x => x.Username).HasMaxLength(50);
            e.HasIndex(x => x.Username).IsUnique();
            e.HasOne(x => x.Member).WithOne(x => x.User).HasForeignKey<User>(x => x.MemberId);
        });
        b.Entity<MealType>().HasIndex(x => x.Name).IsUnique();
        b.Entity<MealType>().Property(x => x.Name).HasMaxLength(50);
        b.Entity<Meal>(e =>
        {
            e.Property(x => x.Quantity).HasPrecision(4, 1);
            e.HasIndex(x => new { x.MemberId, x.Date, x.MealTypeId }).IsUnique();
            e.HasIndex(x => x.Date);
        });
        b.Entity<ExpenseCategory>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(60);
            e.HasIndex(x => new { x.Group, x.Name }).IsUnique();
        });
        b.Entity<BazarTransaction>(e =>
        {
            e.HasQueryFilter(x => x.DeletedAt == null);
            e.HasIndex(x => x.Date);
            e.HasOne(x => x.PurchasedBy).WithMany().HasForeignKey(x => x.PurchasedById);
            e.HasOne(x => x.PaidBy).WithMany().HasForeignKey(x => x.PaidById);
            e.HasMany(x => x.Items).WithOne(x => x.Transaction).HasForeignKey(x => x.BazarTransactionId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<BazarItem>(e =>
        {
            e.HasQueryFilter(x => x.Transaction.DeletedAt == null);
            e.Property(x => x.Quantity).HasPrecision(10, 3);
            e.Property(x => x.Unit).HasMaxLength(20);
        });
        b.Entity<BazarDeposit>(e =>
        {
            e.HasQueryFilter(x => x.DeletedAt == null);
            e.HasIndex(x => x.Date);
            e.HasIndex(x => new { x.MemberId, x.Date });
        });
        b.Entity<Bill>(e =>
        {
            e.HasQueryFilter(x => x.DeletedAt == null);
            e.Property(x => x.Payee).HasMaxLength(100);
            e.HasIndex(x => new { x.Period, x.Kind });
            e.HasIndex(x => x.Period, "UX_Bills_OneRentPerMonth").IsUnique().HasFilter("[Kind] = 'Rent' AND [DeletedAt] IS NULL");
            e.HasIndex(x => new { x.Period, x.Payee }, "UX_Bills_OneSalaryPerKhala").IsUnique().HasFilter("[Kind] = 'Khala' AND [DeletedAt] IS NULL");
            e.HasMany(x => x.Shares).WithOne().HasForeignKey(x => x.BillId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.Payouts).WithOne(x => x.Bill).HasForeignKey(x => x.BillId);
        });
        b.Entity<BillShare>().HasIndex(x => new { x.BillId, x.MemberId }).IsUnique();
        b.Entity<BillPayout>().HasQueryFilter(x => x.DeletedAt == null && x.Bill.DeletedAt == null);
        b.Entity<MemberPayment>(e =>
        {
            e.HasQueryFilter(x => x.DeletedAt == null);
            e.HasIndex(x => x.Date);
            e.HasIndex(x => new { x.MemberId, x.Date });
        });
        b.Entity<MonthlySettlement>(e =>
        {
            e.Property(x => x.SnapshotJson).HasMaxLength(-1);
            e.HasIndex(x => x.Period).IsUnique().HasFilter("[ReopenedAt] IS NULL");
        });
        b.Entity<ActivityLog>(e =>
        {
            e.Property(x => x.OldValues).HasMaxLength(-1);
            e.Property(x => x.NewValues).HasMaxLength(-1);
            e.Property(x => x.Module).HasMaxLength(40);
            e.HasIndex(x => x.At);
            e.HasIndex(x => new { x.Module, x.At });
        });
        b.Entity<Notification>().HasIndex(x => new { x.UserId, x.ReadAt });
        b.Entity<SystemSettings>(e =>
        {
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.PaymentMethods).HasMaxLength(2000);
        });

        // History must survive, so nothing cascades except pure child rows.
        Type[] parents = [typeof(BazarTransaction), typeof(Bill)];
        Type[] children = [typeof(BazarItem), typeof(BillShare)];
        foreach (var fk in b.Model.GetEntityTypes().SelectMany(e => e.GetForeignKeys()))
            if (!(children.Contains(fk.DeclaringEntityType.ClrType) && parents.Contains(fk.PrincipalEntityType.ClrType)))
                fk.DeleteBehavior = DeleteBehavior.Restrict;

        Seed(b);
    }

    private static void Seed(ModelBuilder b)
    {
        b.Entity<SystemSettings>().HasData(new SystemSettings());
        b.Entity<MealType>().HasData(
            new MealType { Id = 1, Name = "Breakfast", SortOrder = 1 },
            new MealType { Id = 2, Name = "Lunch", SortOrder = 2 },
            new MealType { Id = 3, Name = "Dinner", SortOrder = 3 });

        (CategoryGroup Group, bool InRate, string[] Names)[] groups =
        [
            (CategoryGroup.Bazar, true, ["Rice & Grains", "Fish & Meat", "Vegetables", "Oil & Spices", "Eggs & Dairy", "Cooking Gas", "Other Food"]),
            (CategoryGroup.Bazar, false, ["Non-food Items"]),
            (CategoryGroup.Utility, false, ["Electricity", "Gas", "Water", "Internet"]),
            (CategoryGroup.Household, false, ["Cleaning Supplies", "House Maintenance", "Household Items", "Repair Costs", "Other Expenses"]),
        ];
        var id = 1;
        foreach (var (group, inRate, names) in groups)
            foreach (var name in names)
                b.Entity<ExpenseCategory>().HasData(new ExpenseCategory { Id = id++, Name = name, Group = group, IncludeInMealRate = inRate });
    }
}
