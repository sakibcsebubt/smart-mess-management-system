namespace SmartMess.Data.Entities;

public enum UserRole { Owner = 1, Member = 2 }

public enum CategoryGroup { Bazar = 1, Utility = 2, Household = 3 }

public enum BillKind { Rent = 1, Khala = 2, Utility = 3 }

public enum ShareRule { ByDays = 1, Equal = 2, Custom = 3 }

public enum DepositKind { Deposit = 1, Withdrawal = 2 }

public enum PaymentType
{
    MonthlyAdvance = 1,
    MealPayment = 2,
    RentPayment = 3,
    KhalaPayment = 4,
    UtilityPayment = 5,
    AdditionalCollection = 6,
    Refund = 7,
    Adjustment = 8,
    BazarAllocation = 9,
}

public enum LogAction { Created = 1, Updated = 2, Deleted = 3, Closed = 4, Reopened = 5 }

public enum NotificationType { Statement = 1, Payment = 2, Outstanding = 3, MonthClosed = 4, NewMember = 5, ExpenseUpdated = 6 }
