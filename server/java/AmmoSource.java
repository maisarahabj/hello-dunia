import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.tools.*;
import javax.lang.model.type.TypeKind;
import com.sun.source.tree.*;
import com.sun.source.util.*;

// Compiler AST and type analysis only; learner Java executes through the runner.
class AmmoSource {
 static ExpressionTree unwrap(ExpressionTree e){while(e instanceof ParenthesizedTree p)e=p.getExpression();return e;}
 static boolean named(ExpressionTree e,String name){return unwrap(e) instanceof IdentifierTree i&&i.getName().contentEquals(name);}
 static boolean firing(ExpressionTree e){e=unwrap(e);if(named(e,"spacebarButton"))return true;if(e instanceof BinaryTree b&&b.getKind()==Tree.Kind.EQUAL_TO)return(named(b.getLeftOperand(),"spacebarButton")&&b.getRightOperand() instanceof LiteralTree l&&Boolean.TRUE.equals(l.getValue()))||(named(b.getRightOperand(),"spacebarButton")&&b.getLeftOperand() instanceof LiteralTree other&&Boolean.TRUE.equals(other.getValue()));return false;}
 static List<? extends StatementTree> statements(StatementTree s){return s instanceof BlockTree b?b.getStatements():List.of(s);}
 public static void main(String[] args)throws Exception{
  String code=new String(System.in.readAllBytes(),StandardCharsets.UTF_8);
  JavaCompiler compiler=ToolProvider.getSystemJavaCompiler();if(compiler==null)throw new IllegalStateException("JDK required");
  var diagnostics=new DiagnosticCollector<JavaFileObject>();var file=new SimpleJavaFileObject(URI.create("string:///Main.java"),JavaFileObject.Kind.SOURCE){public CharSequence getCharContent(boolean ignore){return code;}};
  try(var manager=compiler.getStandardFileManager(diagnostics,null,StandardCharsets.UTF_8)){
   var task=(JavacTask)compiler.getTask(null,manager,diagnostics,List.of("-proc:none"),null,List.of(file));CompilationUnitTree unit=task.parse().iterator().next();task.analyze();
   if(diagnostics.getDiagnostics().stream().anyMatch(d->d.getKind()==Diagnostic.Kind.ERROR)){System.out.println("SYNTAX");return;}
   Trees trees=Trees.instance(task);var pos=trees.getSourcePositions();
   if(unit.getPackageName()!=null||!unit.getImports().isEmpty()||unit.getTypeDecls().size()!=1||!(unit.getTypeDecls().get(0) instanceof ClassTree cls)||!cls.getSimpleName().contentEquals("Main")){System.out.println("UNSUPPORTED");return;}
   MethodTree main=null;
   for(Tree member:cls.getMembers())if(pos.getStartPosition(unit,member)>=0){if(member instanceof MethodTree m&&m.getName().contentEquals("main")&&main==null)main=m;else if(!(member instanceof MethodTree m&&m.getName().contentEquals("<init>")&&pos.getEndPosition(unit,m)<0)){System.out.println("UNSUPPORTED");return;}}
   if(main==null||main.getBody()==null){System.out.println("UNSUPPORTED");return;}
   List<? extends StatementTree> root=main.getBody().getStatements();
   if(root.size()!=3||!(root.get(0) instanceof VariableTree first)||!(root.get(1) instanceof VariableTree second)||!(root.get(2) instanceof IfTree gate)||gate.getElseStatement()!=null||!firing(gate.getCondition())){System.out.println("UNSUPPORTED");return;}
   Map<String,VariableTree> vars=new HashMap<>();vars.put(first.getName().toString(),first);vars.put(second.getName().toString(),second);
   if(vars.size()!=2||!vars.containsKey("ammo")||!vars.containsKey("spacebarButton")||trees.getTypeMirror(trees.getPath(unit,vars.get("ammo"))).getKind()!=TypeKind.INT||trees.getTypeMirror(trees.getPath(unit,vars.get("spacebarButton"))).getKind()!=TypeKind.BOOLEAN){System.out.println("UNSUPPORTED");return;}
   List<? extends StatementTree> guarded=statements(gate.getThenStatement());if(guarded.size()!=1){System.out.println("UNSUPPORTED");return;}
   StatementTree loop=guarded.get(0),body;String kind;
   if(loop instanceof ForLoopTree f){body=f.getStatement();kind="for";}else if(loop instanceof WhileLoopTree w){body=w.getStatement();kind="while";}else if(loop instanceof DoWhileLoopTree d){body=d.getStatement();kind="do_while";}else{System.out.println("UNSUPPORTED");return;}
   if(!(body instanceof BlockTree block)||block.getStatements().size()!=2||!(block.getStatements().get(0) instanceof ExpressionStatementTree update)||!(block.getStatements().get(1) instanceof ExpressionStatementTree output)||!(output.getExpression() instanceof MethodInvocationTree print)||!print.getMethodSelect().toString().equals("System.out.println")||print.getArguments().size()!=1||!named(print.getArguments().get(0),"ammo")){System.out.println("UNSUPPORTED");return;}
   ExpressionTree change=update.getExpression();boolean decrement=false;
   if(change instanceof UnaryTree u)decrement=Set.of(Tree.Kind.POSTFIX_DECREMENT,Tree.Kind.PREFIX_DECREMENT).contains(u.getKind())&&named(u.getExpression(),"ammo");
   if(change instanceof AssignmentTree a&&named(a.getVariable(),"ammo")){Set<String> refs=new HashSet<>();new TreeScanner<Void,Void>(){public Void visitIdentifier(IdentifierTree id,Void unused){refs.add(id.getName().toString());return null;}}.scan(a.getExpression(),null);decrement=refs.contains("ammo");}
   if(change instanceof CompoundAssignmentTree a&&named(a.getVariable(),"ammo"))decrement=true;
   if(!decrement){System.out.println("UNSUPPORTED");return;}
   Set<String> allowed=Set.of("BLOCK","VARIABLE","PRIMITIVE_TYPE","IDENTIFIER","INT_LITERAL","BOOLEAN_LITERAL","PARENTHESIZED","EXPRESSION_STATEMENT","ASSIGNMENT","PLUS_ASSIGNMENT","MINUS_ASSIGNMENT","MULTIPLY_ASSIGNMENT","DIVIDE_ASSIGNMENT","REMAINDER_ASSIGNMENT","PLUS","MINUS","MULTIPLY","DIVIDE","REMAINDER","UNARY_PLUS","UNARY_MINUS","POSTFIX_DECREMENT","PREFIX_DECREMENT","POSTFIX_INCREMENT","PREFIX_INCREMENT","LOGICAL_COMPLEMENT","CONDITIONAL_AND","CONDITIONAL_OR","EQUAL_TO","NOT_EQUAL_TO","LESS_THAN","LESS_THAN_EQUAL","GREATER_THAN","GREATER_THAN_EQUAL","IF","FOR_LOOP","WHILE_LOOP","DO_WHILE_LOOP","METHOD_INVOCATION","MEMBER_SELECT");
   Set<String> names=new HashSet<>(Set.of("ammo","spacebarButton","System"));boolean[] invalid={false};
   new TreeScanner<Void,Void>(){
    public Void scan(Tree t,Void unused){if(t!=null&&!allowed.contains(t.getKind().name()))invalid[0]=true;return super.scan(t,unused);}
    public Void visitVariable(VariableTree v,Void unused){String n=v.getName().toString();if(n.startsWith("__")||!names.add(n)&&!vars.containsKey(n))invalid[0]=true;scan(v.getInitializer(),unused);return null;}
    public Void visitIdentifier(IdentifierTree i,Void unused){if(!names.contains(i.getName().toString())||i.getName().toString().startsWith("__"))invalid[0]=true;return null;}
    public Void visitIf(IfTree t,Void unused){if(t!=gate)invalid[0]=true;return super.visitIf(t,unused);}
    public Void visitForLoop(ForLoopTree t,Void unused){if(t!=loop)invalid[0]=true;return super.visitForLoop(t,unused);}
    public Void visitWhileLoop(WhileLoopTree t,Void unused){if(t!=loop)invalid[0]=true;return super.visitWhileLoop(t,unused);}
    public Void visitDoWhileLoop(DoWhileLoopTree t,Void unused){if(t!=loop)invalid[0]=true;return super.visitDoWhileLoop(t,unused);}
    public Void visitMethodInvocation(MethodInvocationTree t,Void unused){if(t!=print)invalid[0]=true;return super.visitMethodInvocation(t,unused);}
    void target(ExpressionTree t,Tree owner){if(!(t instanceof IdentifierTree i)||i.getName().contentEquals("spacebarButton")||(i.getName().contentEquals("ammo")&&owner!=change))invalid[0]=true;}
    public Void visitAssignment(AssignmentTree t,Void unused){target(t.getVariable(),t);return super.visitAssignment(t,unused);}
    public Void visitCompoundAssignment(CompoundAssignmentTree t,Void unused){target(t.getVariable(),t);return super.visitCompoundAssignment(t,unused);}
    public Void visitUnary(UnaryTree t,Void unused){if(Set.of(Tree.Kind.POSTFIX_DECREMENT,Tree.Kind.PREFIX_DECREMENT,Tree.Kind.POSTFIX_INCREMENT,Tree.Kind.PREFIX_INCREMENT).contains(t.getKind()))target(t.getExpression(),t);return super.visitUnary(t,unused);}
   }.scan(main.getBody(),null);
   if(invalid[0]){System.out.println("UNSUPPORTED");return;}
   System.out.println("OK\t"+kind);
   System.out.println("MAIN_START\t"+(pos.getStartPosition(unit,main.getBody())+1));
   System.out.println("MAIN_END\t"+(pos.getEndPosition(unit,main.getBody())-1));
   System.out.println("INITIAL\t"+pos.getEndPosition(unit,second));
   System.out.println("ITERATION\t"+(pos.getStartPosition(unit,block)+1));
   System.out.println("UPDATE\t"+pos.getEndPosition(unit,update));
   System.out.println("OUTPUT\t"+pos.getEndPosition(unit,output));
  }
 }
}
